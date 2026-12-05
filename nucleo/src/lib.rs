//! Núcleo de la tabla de registros, expuesto a JavaScript sin `wasm-bindgen`.
//!
//! El intercambio es a mano y por memoria compartida:
//! 1. JS pide memoria con [`reservar`], copia ahí los datos y llama a la función.
//! 2. La respuesta (o el texto de error) queda en un búfer que JS lee con
//!    [`salida_ptr`] y [`salida_len`].
//! 3. JS devuelve la memoria con [`liberar`].
//!
//! Cada instancia de WebAssembly guarda una sola tabla y su última consulta:
//! la capa web crea una instancia por tabla.

pub mod agrupacion;
pub mod condicion;
pub mod consulta;
pub mod datos;

#[cfg(test)]
mod pruebas;

use std::alloc::{Layout, alloc, dealloc};
use std::cell::RefCell;

use consulta::{Criterio, Resultado};
use datos::{Categorica, Columna, Tabla};

/// Alineación de 8 bytes: alcanza para leer `f64`, `i32` y `u32` directamente.
const ALINEACION: usize = 8;

thread_local! {
    static TABLA: RefCell<Option<Tabla>> = const { RefCell::new(None) };
    static RESULTADO: RefCell<Option<Resultado>> = const { RefCell::new(None) };
    static SALIDA: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

/// Deja la respuesta en el búfer de salida: `0` si salió bien, `1` si es un error.
fn responder(resultado: Result<Vec<u8>, String>) -> i32 {
    let (estado, bytes) = match resultado {
        Ok(bytes) => (0, bytes),
        Err(error) => (1, error.into_bytes()),
    };
    SALIDA.with_borrow_mut(|salida| *salida = bytes);
    estado
}

/// # Safety
/// `ptr` debe apuntar a `cantidad` valores de `T` alineados.
unsafe fn copiar<T: Copy>(ptr: *const T, cantidad: usize) -> Vec<T> {
    if cantidad == 0 {
        return Vec::new();
    }
    unsafe { std::slice::from_raw_parts(ptr, cantidad) }.to_vec()
}

/// Textos que llegan juntos, cada uno terminado en `\0`.
///
/// # Safety
/// `ptr` debe apuntar a `largo` bytes válidos.
unsafe fn textos(ptr: *const u8, largo: usize) -> Vec<String> {
    if largo == 0 {
        return Vec::new();
    }
    let bytes = unsafe { std::slice::from_raw_parts(ptr, largo) };
    let mut lista: Vec<String> = bytes.split(|&b| b == 0).map(|t| String::from_utf8_lossy(t).into_owned()).collect();
    // Tras el último `\0` queda un tramo vacío que no es un texto.
    lista.pop();
    lista
}

fn agregar(columna: Columna) -> i32 {
    let resultado = TABLA.with_borrow_mut(|tabla| match tabla.as_mut() {
        Some(tabla) => tabla.agregar(columna).map(|indice| (indice as u32).to_le_bytes().to_vec()),
        None => Err("La tabla no está iniciada.".into()),
    });
    responder(resultado)
}

#[unsafe(no_mangle)]
pub extern "C" fn reservar(tamanio: usize) -> *mut u8 {
    if tamanio == 0 {
        return ALINEACION as *mut u8;
    }
    let disposicion = Layout::from_size_align(tamanio, ALINEACION).expect("tamaño válido");
    unsafe { alloc(disposicion) }
}

/// # Safety
/// `ptr` y `tamanio` tienen que venir de una llamada previa a [`reservar`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn liberar(ptr: *mut u8, tamanio: usize) {
    if tamanio == 0 {
        return;
    }
    unsafe { dealloc(ptr, Layout::from_size_align_unchecked(tamanio, ALINEACION)) };
}

#[unsafe(no_mangle)]
pub extern "C" fn salida_ptr() -> *const u8 {
    SALIDA.with_borrow(|salida| salida.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn salida_len() -> usize {
    SALIDA.with_borrow(|salida| salida.len())
}

/// Descarta la tabla anterior (y su consulta) y prepara una con `registros` filas.
#[unsafe(no_mangle)]
pub extern "C" fn iniciar(registros: usize) {
    TABLA.with_borrow_mut(|tabla| *tabla = Some(Tabla::nueva(registros)));
    RESULTADO.with_borrow_mut(|resultado| *resultado = None);
}

/// Columna numérica (`NaN` = sin valor). Salida: índice de la columna (`u32`).
///
/// # Safety
/// `valores_ptr` debe apuntar a `cantidad` valores `f64`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn agregar_numerica(valores_ptr: *const f64, cantidad: usize) -> i32 {
    agregar(Columna::Numerica(unsafe { copiar(valores_ptr, cantidad) }))
}

/// Columna de categorías codificada por diccionario. `claves` trae la clave de
/// búsqueda de cada entrada terminada en `\0`. Con `con_inicios != 0`, cada
/// registro tiene varios valores y `inicios` trae `registros + 1` posiciones.
/// Salida: índice de la columna (`u32`).
///
/// # Safety
/// Los punteros deben apuntar a memoria reservada con los largos indicados.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn agregar_categorica(
    codigos_ptr: *const u32,
    cantidad_codigos: usize,
    inicios_ptr: *const u32,
    con_inicios: u32,
    claves_ptr: *const u8,
    claves_len: usize,
) -> i32 {
    let registros = TABLA.with_borrow(|tabla| tabla.as_ref().map_or(0, |t| t.registros));
    let categorica = Categorica {
        codigos: unsafe { copiar(codigos_ptr, cantidad_codigos) },
        inicios: (con_inicios != 0).then(|| unsafe { copiar(inicios_ptr, registros + 1) }),
        claves: unsafe { textos(claves_ptr, claves_len) },
    };
    agregar(Columna::Categorica(categorica))
}

/// Filtra, ordena y totaliza; el resultado queda guardado para [`pagina`].
/// `orden` trae pares `i32` (columna, `1` si es descendente); `sumar`, índices
/// de columnas numéricas. Salida: cantidad de registros (`u32`) y un `f64` por
/// columna sumada.
///
/// # Safety
/// Los punteros deben apuntar a memoria reservada con los largos indicados.
#[unsafe(no_mangle)]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn consultar(
    programa_ptr: *const f64,
    programa_len: usize,
    textos_ptr: *const u8,
    textos_len: usize,
    orden_ptr: *const i32,
    criterios: usize,
    sumar_ptr: *const u32,
    cantidad_sumar: usize,
) -> i32 {
    let programa = unsafe { copiar(programa_ptr, programa_len) };
    let buscados = unsafe { textos(textos_ptr, textos_len) };
    let pares = unsafe { copiar(orden_ptr, criterios * 2) };
    let orden: Vec<Criterio> = pares
        .as_chunks::<2>()
        .0
        .iter()
        .map(|[columna, descendente]| Criterio { columna: (*columna).max(0) as usize, descendente: *descendente == 1 })
        .collect();
    let sumar: Vec<usize> = unsafe { copiar(sumar_ptr, cantidad_sumar) }.into_iter().map(|c| c as usize).collect();

    let resultado = TABLA.with_borrow(|tabla| {
        let tabla = tabla.as_ref().ok_or("La tabla no está iniciada.")?;
        let nodo = condicion::leer(&programa, &buscados, tabla)?;
        consulta::consultar(tabla, &nodo, &orden, &sumar)
    });
    responder(resultado.map(|resultado| {
        let mut bytes = (resultado.indices.len() as u32).to_le_bytes().to_vec();
        for total in &resultado.totales {
            bytes.extend_from_slice(&total.to_le_bytes());
        }
        RESULTADO.with_borrow_mut(|guardado| *guardado = Some(resultado));
        bytes
    }))
}

/// Tramo de la última consulta. Salida: posiciones de los registros (`u32`).
#[unsafe(no_mangle)]
pub extern "C" fn pagina(desde: usize, limite: usize) -> i32 {
    let resultado = RESULTADO.with_borrow(|resultado| match resultado {
        Some(resultado) => Ok(resultado.pagina(desde, limite).iter().flat_map(|i| i.to_le_bytes()).collect()),
        None => Err("Todavía no hay una consulta.".into()),
    });
    responder(resultado)
}

/// Agrupa por una columna de categorías los registros que cumplen el programa.
/// Salida en `f64`: cantidad de grupos y, por grupo, código ([`datos::SIN_CODIGO`]
/// = vacío), cantidad de registros y un total por columna de `sumar`.
///
/// # Safety
/// Los punteros deben apuntar a memoria reservada con los largos indicados.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn agrupar(
    programa_ptr: *const f64,
    programa_len: usize,
    textos_ptr: *const u8,
    textos_len: usize,
    columna: usize,
    sumar_ptr: *const u32,
    cantidad_sumar: usize,
) -> i32 {
    let programa = unsafe { copiar(programa_ptr, programa_len) };
    let buscados = unsafe { textos(textos_ptr, textos_len) };
    let sumar: Vec<usize> = unsafe { copiar(sumar_ptr, cantidad_sumar) }.into_iter().map(|c| c as usize).collect();
    let resultado = TABLA.with_borrow(|tabla| {
        let tabla = tabla.as_ref().ok_or("La tabla no está iniciada.")?;
        let nodo = condicion::leer(&programa, &buscados, tabla)?;
        agrupacion::agrupar(tabla, &nodo, columna, &sumar)
    });
    responder(resultado.map(|grupos| {
        let mut salida = vec![grupos.len() as f64];
        for grupo in &grupos {
            salida.push(f64::from(grupo.codigo));
            salida.push(f64::from(grupo.cantidad));
            salida.extend_from_slice(&grupo.totales);
        }
        salida.iter().flat_map(|v| v.to_le_bytes()).collect()
    }))
}
