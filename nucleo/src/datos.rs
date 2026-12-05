//! Columnas de la tabla, ya codificadas por la capa web.
//!
//! - Numérica: un `f64` por registro; `NaN` es «sin valor». Las fechas llegan
//!   también como número (día o milisegundos), así se filtran y ordenan igual.
//! - Categórica: un código por registro (o varios, con `inicios`) que apunta a
//!   un diccionario. La capa web arma el diccionario en orden alfabético del
//!   idioma, así ordenar por código es ordenar por nombre. Cada entrada trae
//!   además su clave de búsqueda (minúsculas, sin tildes) para buscar texto.

/// Código de «sin valor» en una columna categórica de un solo valor.
pub const SIN_CODIGO: u32 = u32::MAX;

pub enum Columna {
    Numerica(Vec<f64>),
    Categorica(Categorica),
}

pub struct Categorica {
    pub codigos: Vec<u32>,
    /// `registros + 1` posiciones en `codigos` si cada registro tiene varios valores.
    pub inicios: Option<Vec<u32>>,
    pub claves: Vec<String>,
}

impl Categorica {
    /// Códigos de un registro: ninguno, uno o varios.
    pub fn codigos_de(&self, registro: usize) -> &[u32] {
        match &self.inicios {
            Some(inicios) => {
                let desde = inicios[registro] as usize;
                let hasta = inicios[registro + 1] as usize;
                &self.codigos[desde..hasta]
            }
            None => {
                let codigo = &self.codigos[registro..registro + 1];
                if codigo[0] == SIN_CODIGO { &[] } else { codigo }
            }
        }
    }

    /// Código por el que se ordena: el primero (el diccionario ya está ordenado).
    pub fn clave_de_orden(&self, registro: usize) -> u32 {
        self.codigos_de(registro).first().copied().unwrap_or(SIN_CODIGO)
    }
}

pub struct Tabla {
    pub registros: usize,
    pub columnas: Vec<Columna>,
}

impl Tabla {
    pub fn nueva(registros: usize) -> Self {
        Self { registros, columnas: Vec::new() }
    }

    /// Agrega una columna y devuelve su índice, o error si no tiene el largo de la tabla.
    pub fn agregar(&mut self, columna: Columna) -> Result<usize, String> {
        let largo_ok = match &columna {
            Columna::Numerica(valores) => valores.len() == self.registros,
            Columna::Categorica(c) => match &c.inicios {
                Some(inicios) => {
                    inicios.len() == self.registros + 1
                        && inicios.last().is_some_and(|&fin| fin as usize == c.codigos.len())
                        && inicios.windows(2).all(|par| par[0] <= par[1])
                }
                None => c.codigos.len() == self.registros,
            },
        };
        if !largo_ok {
            return Err("La columna no tiene un valor por registro.".into());
        }
        if let Columna::Categorica(c) = &columna {
            let tope = c.claves.len() as u32;
            if c.codigos.iter().any(|&codigo| codigo != SIN_CODIGO && codigo >= tope) {
                return Err("Hay códigos fuera del diccionario.".into());
            }
            // En las listas de varios valores, «sin valor» es la lista vacía, no un código.
            if c.inicios.is_some() && c.codigos.contains(&SIN_CODIGO) {
                return Err("Una lista de valores no puede traer el código de vacío.".into());
            }
        }
        self.columnas.push(columna);
        Ok(self.columnas.len() - 1)
    }
}
