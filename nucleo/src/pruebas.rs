//! Pruebas del núcleo sin pasar por WebAssembly.

use crate::agrupacion::agrupar;
use crate::condicion::leer;
use crate::consulta::{Criterio, consultar};
use crate::datos::{Categorica, Columna, SIN_CODIGO, Tabla};

/// Cinco registros: precio, sucursal (diccionario ordenado) y etiquetas (varias por registro).
///
/// | # | precio | sucursal | etiquetas |
/// |---|---|---|---|
/// | 0 | 10 | centro | oferta |
/// | 1 | NaN | norte | — |
/// | 2 | 30 | — | oferta, nuevo |
/// | 3 | 20 | centro | nuevo |
/// | 4 | 5 | sur | — |
fn tabla() -> Tabla {
    let mut tabla = Tabla::nueva(5);
    tabla.agregar(Columna::Numerica(vec![10.0, f64::NAN, 30.0, 20.0, 5.0])).unwrap();
    tabla
        .agregar(Columna::Categorica(Categorica {
            codigos: vec![0, 1, SIN_CODIGO, 0, 2],
            inicios: None,
            claves: vec!["centro".into(), "norte".into(), "sur".into()],
        }))
        .unwrap();
    tabla
        .agregar(Columna::Categorica(Categorica {
            codigos: vec![1, 1, 0, 0],
            inicios: Some(vec![0, 1, 1, 3, 4, 4]),
            claves: vec!["nuevo".into(), "oferta".into()],
        }))
        .unwrap();
    tabla
}

fn filtrar(programa: &[f64], textos: &[&str]) -> Vec<u32> {
    let tabla = tabla();
    let textos: Vec<String> = textos.iter().map(|t| t.to_string()).collect();
    let nodo = leer(programa, &textos, &tabla).unwrap();
    consultar(&tabla, &nodo, &[], &[]).unwrap().indices
}

#[test]
fn sin_condicion_devuelve_todo() {
    assert_eq!(filtrar(&[], &[]), vec![0, 1, 2, 3, 4]);
}

#[test]
fn comparaciones_numericas() {
    assert_eq!(filtrar(&[10.0, 0.0, 5.0, 10.0, 0.0], &[]), vec![2, 3]);
    assert_eq!(filtrar(&[10.0, 0.0, 7.0, 10.0, 20.0], &[]), vec![0, 3]);
    // «Distinto de» incluye el vacío.
    assert_eq!(filtrar(&[10.0, 0.0, 2.0, 10.0, 0.0], &[]), vec![1, 2, 3, 4]);
}

#[test]
fn codigos_y_negacion_con_vacios() {
    assert_eq!(filtrar(&[20.0, 1.0, 1.0, 1.0, 0.0], &[]), vec![0, 3]);
    // «Ninguno de centro» incluye el registro sin sucursal.
    assert_eq!(filtrar(&[20.0, 1.0, 2.0, 1.0, 0.0], &[]), vec![1, 2, 4]);
    // Un código inexistente no rompe: no marca nada.
    assert_eq!(filtrar(&[20.0, 1.0, 1.0, 1.0, 99.0], &[]), Vec::<u32>::new());
}

#[test]
fn varios_valores_por_registro() {
    assert_eq!(filtrar(&[20.0, 2.0, 1.0, 1.0, 0.0], &[]), vec![2, 3]);
    assert_eq!(filtrar(&[21.0, 2.0, 0.0], &[]), vec![1, 4]);
}

#[test]
fn texto_contiene_empieza_e_igual() {
    assert_eq!(filtrar(&[22.0, 1.0, 1.0, 0.0], &["nt"]), vec![0, 3]);
    assert_eq!(filtrar(&[22.0, 1.0, 3.0, 0.0], &["no"]), vec![1]);
    assert_eq!(filtrar(&[22.0, 1.0, 4.0, 0.0], &["sur"]), vec![4]);
    assert_eq!(filtrar(&[22.0, 1.0, 2.0, 0.0], &["nt"]), vec![1, 2, 4]);
}

#[test]
fn conectores_y_no() {
    // (precio > 8) Y (sucursal es centro O sur)
    let programa = [1.0, 2.0, 10.0, 0.0, 5.0, 8.0, 0.0, 2.0, 2.0, 20.0, 1.0, 1.0, 1.0, 0.0, 20.0, 1.0, 1.0, 1.0, 2.0];
    assert_eq!(filtrar(&programa, &[]), vec![0, 3]);
    assert_eq!(filtrar(&[3.0, 21.0, 0.0, 1.0], &[]), vec![1]);
}

#[test]
fn programas_invalidos_dan_error() {
    let tabla = tabla();
    assert!(leer(&[10.0, 1.0, 1.0, 0.0, 0.0], &[], &tabla).is_err(), "columna no numérica");
    assert!(leer(&[1.0, 2.0, 4.0], &[], &tabla).is_err(), "incompleto");
    assert!(leer(&[4.0, 4.0], &[], &tabla).is_err(), "datos de más");
    assert!(leer(&[22.0, 1.0, 1.0, 3.0], &[], &tabla).is_err(), "texto inexistente");
    assert!(leer(&[99.0], &[], &tabla).is_err(), "tipo desconocido");
}

#[test]
fn orden_con_vacios_al_final_y_estable() {
    let tabla = tabla();
    let todo = leer(&[], &[], &tabla).unwrap();
    let por = |columna, descendente| consultar(&tabla, &todo, &[Criterio { columna, descendente }], &[]).unwrap().indices;
    assert_eq!(por(0, false), vec![4, 0, 3, 2, 1]);
    assert_eq!(por(0, true), vec![2, 3, 0, 4, 1]);
    // Empate en «centro»: queda el orden original (0 antes que 3).
    assert_eq!(por(1, false), vec![0, 3, 1, 4, 2]);
    assert_eq!(por(1, true), vec![4, 1, 0, 3, 2]);
}

#[test]
fn totales_ignoran_vacios_y_pagina_recorta() {
    let tabla = tabla();
    let todo = leer(&[], &[], &tabla).unwrap();
    let resultado = consultar(&tabla, &todo, &[], &[0]).unwrap();
    assert_eq!(resultado.totales, vec![65.0]);
    assert_eq!(resultado.pagina(3, 10), &[3, 4]);
    assert_eq!(resultado.pagina(9, 10), &[] as &[u32]);
    assert!(consultar(&tabla, &todo, &[], &[1]).is_err(), "no se suma una categoría");
}

#[test]
fn columnas_mal_armadas_se_rechazan() {
    let mut tabla = Tabla::nueva(2);
    assert!(tabla.agregar(Columna::Numerica(vec![1.0])).is_err());
    let fuera = Categorica { codigos: vec![0, 5], inicios: None, claves: vec!["a".into()] };
    assert!(tabla.agregar(Columna::Categorica(fuera)).is_err());
    let inicios_rotos = Categorica { codigos: vec![0], inicios: Some(vec![0, 2, 1]), claves: vec!["a".into()] };
    assert!(tabla.agregar(Columna::Categorica(inicios_rotos)).is_err());
}

#[test]
fn agrupa_con_vacio_al_final_y_multivalor() {
    let tabla = tabla();
    let todo = leer(&[4.0], &[], &tabla).unwrap();
    // Por sucursal: centro (0, 3), norte (1), sur (4), vacío (2).
    let grupos = agrupar(&tabla, &todo, 1, &[0]).unwrap();
    let resumen: Vec<(u32, u32, f64)> = grupos.iter().map(|g| (g.codigo, g.cantidad, g.totales[0])).collect();
    assert_eq!(resumen, vec![(0, 2, 30.0), (1, 1, 0.0), (2, 1, 5.0), (SIN_CODIGO, 1, 30.0)]);
    // Por etiquetas: un registro con dos etiquetas cuenta en ambas.
    let grupos = agrupar(&tabla, &todo, 2, &[]).unwrap();
    let resumen: Vec<(u32, u32)> = grupos.iter().map(|g| (g.codigo, g.cantidad)).collect();
    assert_eq!(resumen, vec![(0, 2), (1, 2), (SIN_CODIGO, 2)]);
    // Con condición: precio > 8 deja 0, 2, 3.
    let caros = leer(&[10.0, 0.0, 5.0, 8.0, 0.0], &[], &tabla).unwrap();
    let grupos = agrupar(&tabla, &caros, 1, &[]).unwrap();
    assert_eq!(grupos.iter().map(|g| (g.codigo, g.cantidad)).collect::<Vec<_>>(), vec![(0, 2), (SIN_CODIGO, 1)]);
    assert!(agrupar(&tabla, &todo, 0, &[]).is_err(), "una columna numérica no se agrupa");
}
