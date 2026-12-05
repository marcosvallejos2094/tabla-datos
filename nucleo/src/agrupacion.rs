//! Agrupar: cuántos registros que cumplen una condición caen en cada valor de
//! una columna de categorías, y cuánto suman. Un registro con varios valores
//! (etiquetas) cuenta en cada uno; uno sin valor, en el grupo vacío.
//!
//! No toca la consulta guardada: abrir un grupo es, para la capa web, otra
//! consulta con la condición del grupo sumada.

use crate::condicion::Nodo;
use crate::datos::{Columna, SIN_CODIGO, Tabla};

pub struct Grupo {
    /// Código del diccionario, o [`SIN_CODIGO`] para «sin valor».
    pub codigo: u32,
    pub cantidad: u32,
    pub totales: Vec<f64>,
}

/// Grupos en el orden del diccionario (que ya es el orden de los nombres) y el vacío al final.
pub fn agrupar(tabla: &Tabla, condicion: &Nodo, columna: usize, sumar: &[usize]) -> Result<Vec<Grupo>, String> {
    let categorica = match tabla.columnas.get(columna) {
        Some(Columna::Categorica(c)) => c,
        _ => return Err(format!("No se puede agrupar por la columna {columna}: no es de categorías.")),
    };
    let mut sumables = Vec::with_capacity(sumar.len());
    for &c in sumar {
        match tabla.columnas.get(c) {
            Some(Columna::Numerica(valores)) => sumables.push(valores),
            _ => return Err(format!("La columna {c} no se puede sumar.")),
        }
    }
    // Una casilla por entrada del diccionario y una más, al final, para el vacío.
    let vacio = categorica.claves.len();
    let mut cantidades = vec![0u32; vacio + 1];
    let mut totales = vec![0.0f64; (vacio + 1) * sumables.len()];
    let mut sumar_en = |casilla: usize, registro: usize| {
        cantidades[casilla] += 1;
        for (k, valores) in sumables.iter().enumerate() {
            let valor = valores[registro];
            if !valor.is_nan() {
                totales[casilla * sumables.len() + k] += valor;
            }
        }
    };
    for registro in (0..tabla.registros).filter(|&r| condicion.cumple(tabla, r)) {
        let codigos = categorica.codigos_de(registro);
        if codigos.is_empty() {
            sumar_en(vacio, registro);
        }
        for &codigo in codigos {
            sumar_en(codigo as usize, registro);
        }
    }
    Ok((0..=vacio)
        .filter(|&casilla| cantidades[casilla] > 0)
        .map(|casilla| Grupo {
            codigo: if casilla == vacio { SIN_CODIGO } else { casilla as u32 },
            cantidad: cantidades[casilla],
            totales: totales[casilla * sumables.len()..(casilla + 1) * sumables.len()].to_vec(),
        })
        .collect())
}
