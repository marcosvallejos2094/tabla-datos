//! Resultado de una consulta: qué registros cumplen la condición, en qué
//! orden y cuánto suman las columnas pedidas. Se calcula una vez y queda
//! guardado: pasar de página solo recorta la lista, no vuelve a filtrar.

use std::cmp::Ordering;

use crate::condicion::Nodo;
use crate::datos::{Columna, SIN_CODIGO, Tabla};

/// Criterio de orden: columna y si va de mayor a menor.
#[derive(Clone, Copy)]
pub struct Criterio {
    pub columna: usize,
    pub descendente: bool,
}

pub struct Resultado {
    /// Registros que cumplen, ya ordenados (posiciones en los datos originales).
    pub indices: Vec<u32>,
    pub totales: Vec<f64>,
}

/// Compara dos registros por una columna. Lo vacío va siempre al final, también
/// de mayor a menor: arriba se quiere ver lo que tiene dato.
fn comparar(columna: &Columna, a: usize, b: usize, descendente: bool) -> Ordering {
    let (vacio_a, vacio_b, orden) = match columna {
        Columna::Numerica(valores) => {
            let (x, y) = (valores[a], valores[b]);
            (x.is_nan(), y.is_nan(), x.partial_cmp(&y).unwrap_or(Ordering::Equal))
        }
        Columna::Categorica(c) => {
            let (x, y) = (c.clave_de_orden(a), c.clave_de_orden(b));
            (x == SIN_CODIGO, y == SIN_CODIGO, x.cmp(&y))
        }
    };
    match (vacio_a, vacio_b) {
        (true, true) => Ordering::Equal,
        (true, false) => Ordering::Greater,
        (false, true) => Ordering::Less,
        _ if descendente => orden.reverse(),
        _ => orden,
    }
}

pub fn consultar(tabla: &Tabla, condicion: &Nodo, orden: &[Criterio], sumar: &[usize]) -> Result<Resultado, String> {
    for criterio in orden {
        if criterio.columna >= tabla.columnas.len() {
            return Err(format!("No se puede ordenar por la columna {}: no existe.", criterio.columna));
        }
    }
    let mut totales = Vec::with_capacity(sumar.len());
    let mut sumables = Vec::with_capacity(sumar.len());
    for &columna in sumar {
        match tabla.columnas.get(columna) {
            Some(Columna::Numerica(valores)) => sumables.push(valores),
            _ => return Err(format!("La columna {columna} no se puede sumar.")),
        }
        totales.push(0.0);
    }

    let mut indices: Vec<u32> = (0..tabla.registros)
        .filter(|&registro| condicion.cumple(tabla, registro))
        .map(|registro| registro as u32)
        .collect();

    for &registro in &indices {
        for (total, valores) in totales.iter_mut().zip(&sumables) {
            let valor = valores[registro as usize];
            if !valor.is_nan() {
                *total += valor;
            }
        }
    }

    if !orden.is_empty() {
        // Orden estable: a igualdad, se respeta el orden en que llegaron los datos.
        indices.sort_by(|&a, &b| {
            orden
                .iter()
                .map(|c| comparar(&tabla.columnas[c.columna], a as usize, b as usize, c.descendente))
                .find(|o| *o != Ordering::Equal)
                .unwrap_or(Ordering::Equal)
        });
    }
    Ok(Resultado { indices, totales })
}

impl Resultado {
    /// Un tramo de la lista; fuera de rango devuelve lo que haya (o nada).
    pub fn pagina(&self, desde: usize, limite: usize) -> &[u32] {
        let inicio = desde.min(self.indices.len());
        let fin = inicio.saturating_add(limite).min(self.indices.len());
        &self.indices[inicio..fin]
    }
}
