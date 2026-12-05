//! Condición de búsqueda: un programa de `f64` que arma la capa web y se lee
//! una vez como árbol. Formato (prefijo, cada nodo empieza por su tipo):
//!
//! | Nodo | Contenido |
//! |---|---|
//! | `1` Y / `2` O | cantidad de hijos, luego los hijos |
//! | `3` NO | un hijo |
//! | `4` verdadero / `5` falso | — |
//! | `10` número | columna, operador, a, b |
//! | `20` códigos | columna, modo (`1` alguno de / `2` ninguno de), cantidad, códigos… |
//! | `21` con valor | columna, `1` con valor / `0` sin valor |
//! | `22` texto | columna, modo (`1` contiene, `2` no contiene, `3` empieza, `4` igual), índice del texto |
//!
//! Operadores numéricos: `1` =, `2` ≠, `3` <, `4` ≤, `5` >, `6` ≥, `7` entre a y b
//! (ambos incluidos). Los textos a buscar viajan aparte, ya en minúsculas y sin
//! tildes, igual que las claves del diccionario.
//!
//! Las negaciones («≠», «ninguno de», «no contiene») incluyen los registros sin
//! valor: quien pide «distinto de Centro» espera ver también los vacíos.

use crate::datos::{Categorica, Columna, Tabla};

pub enum Nodo {
    Y(Vec<Nodo>),
    O(Vec<Nodo>),
    No(Box<Nodo>),
    Constante(bool),
    Numero { columna: usize, operador: u8, a: f64, b: f64 },
    /// `dentro[codigo]` dice si el código cumple; `negar` invierte el resultado.
    Codigos { columna: usize, dentro: Vec<bool>, negar: bool },
    ConValor { columna: usize, con: bool },
}

struct Lector<'a> {
    programa: &'a [f64],
    posicion: usize,
}

impl Lector<'_> {
    fn siguiente(&mut self) -> Result<f64, String> {
        let valor = *self.programa.get(self.posicion).ok_or("La condición está incompleta.")?;
        self.posicion += 1;
        Ok(valor)
    }

    fn entero(&mut self) -> Result<usize, String> {
        let valor = self.siguiente()?;
        if valor < 0.0 || valor.fract() != 0.0 || !valor.is_finite() {
            return Err("La condición trae un índice inválido.".into());
        }
        Ok(valor as usize)
    }
}

/// Lee el programa completo como árbol, validando columnas y códigos.
pub fn leer(programa: &[f64], textos: &[String], tabla: &Tabla) -> Result<Nodo, String> {
    if programa.is_empty() {
        return Ok(Nodo::Constante(true));
    }
    let mut lector = Lector { programa, posicion: 0 };
    let nodo = leer_nodo(&mut lector, textos, tabla)?;
    if lector.posicion != programa.len() {
        return Err("La condición tiene datos de más.".into());
    }
    Ok(nodo)
}

fn categorica(tabla: &Tabla, columna: usize) -> Result<&Categorica, String> {
    match tabla.columnas.get(columna) {
        Some(Columna::Categorica(c)) => Ok(c),
        _ => Err(format!("La columna {columna} no es de categorías.")),
    }
}

fn leer_nodo(lector: &mut Lector, textos: &[String], tabla: &Tabla) -> Result<Nodo, String> {
    let tipo = lector.entero()?;
    match tipo {
        1 | 2 => {
            let cantidad = lector.entero()?;
            let mut hijos = Vec::with_capacity(cantidad.min(64));
            for _ in 0..cantidad {
                hijos.push(leer_nodo(lector, textos, tabla)?);
            }
            Ok(if tipo == 1 { Nodo::Y(hijos) } else { Nodo::O(hijos) })
        }
        3 => Ok(Nodo::No(Box::new(leer_nodo(lector, textos, tabla)?))),
        4 => Ok(Nodo::Constante(true)),
        5 => Ok(Nodo::Constante(false)),
        10 => {
            let columna = lector.entero()?;
            if !matches!(tabla.columnas.get(columna), Some(Columna::Numerica(_))) {
                return Err(format!("La columna {columna} no es numérica."));
            }
            let operador = lector.entero()?;
            if !(1..=7).contains(&operador) {
                return Err("Operador numérico desconocido.".into());
            }
            let a = lector.siguiente()?;
            let b = lector.siguiente()?;
            Ok(Nodo::Numero { columna, operador: operador as u8, a, b })
        }
        20 => {
            let columna = lector.entero()?;
            let modo = lector.entero()?;
            let cantidad = lector.entero()?;
            let diccionario = categorica(tabla, columna)?.claves.len();
            let mut dentro = vec![false; diccionario];
            for _ in 0..cantidad {
                // Un código que no existe (un valor que no está en los datos) no marca nada.
                if let Some(marca) = dentro.get_mut(lector.entero()?) {
                    *marca = true;
                }
            }
            Ok(Nodo::Codigos { columna, dentro, negar: modo == 2 })
        }
        21 => {
            let columna = lector.entero()?;
            if columna >= tabla.columnas.len() {
                return Err(format!("La columna {columna} no existe."));
            }
            Ok(Nodo::ConValor { columna, con: lector.entero()? == 1 })
        }
        22 => {
            let columna = lector.entero()?;
            let modo = lector.entero()?;
            let buscado = textos.get(lector.entero()?).ok_or("Falta el texto a buscar.")?;
            let claves = &categorica(tabla, columna)?.claves;
            // Se recorre el diccionario una vez: después cada registro solo mira su código.
            let cumple = |clave: &String| match modo {
                1 | 2 => clave.contains(buscado.as_str()),
                3 => clave.starts_with(buscado.as_str()),
                _ => clave == buscado,
            };
            let dentro = claves.iter().map(cumple).collect();
            Ok(Nodo::Codigos { columna, dentro, negar: modo == 2 })
        }
        _ => Err(format!("Tipo de condición desconocido: {tipo}.")),
    }
}

impl Nodo {
    pub fn cumple(&self, tabla: &Tabla, registro: usize) -> bool {
        match self {
            Nodo::Y(hijos) => hijos.iter().all(|hijo| hijo.cumple(tabla, registro)),
            Nodo::O(hijos) => hijos.iter().any(|hijo| hijo.cumple(tabla, registro)),
            Nodo::No(hijo) => !hijo.cumple(tabla, registro),
            Nodo::Constante(valor) => *valor,
            Nodo::Numero { columna, operador, a, b } => {
                let Columna::Numerica(valores) = &tabla.columnas[*columna] else { return false };
                let x = valores[registro];
                if x.is_nan() {
                    // Sin valor solo cumple «distinto de».
                    return *operador == 2;
                }
                match operador {
                    1 => x == *a,
                    2 => x != *a,
                    3 => x < *a,
                    4 => x <= *a,
                    5 => x > *a,
                    6 => x >= *a,
                    _ => x >= *a && x <= *b,
                }
            }
            Nodo::Codigos { columna, dentro, negar } => {
                let Columna::Categorica(c) = &tabla.columnas[*columna] else { return false };
                let alguno = c.codigos_de(registro).iter().any(|&codigo| dentro[codigo as usize]);
                alguno != *negar
            }
            Nodo::ConValor { columna, con } => {
                let tiene = match &tabla.columnas[*columna] {
                    Columna::Numerica(valores) => !valores[registro].is_nan(),
                    Columna::Categorica(c) => !c.codigos_de(registro).is_empty(),
                };
                tiene == *con
            }
        }
    }
}
