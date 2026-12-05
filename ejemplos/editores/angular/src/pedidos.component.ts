import { AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, signal, ViewChild } from "@angular/core";
import type { DetalleFila, ElementoTablaDatos } from "tabla-datos";
import "tabla-datos";
import { campos, datos, filtros } from "./datos.js";

@Component({
  selector: "app-pedidos",
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <tabla-datos #tabla seleccionable (fila)="alTocar($event)"></tabla-datos>
    <p>{{ abierto() ? "Abriste " + abierto() : "Tocá un pedido." }}</p>
  `,
})
export class PedidosComponent implements AfterViewInit {
  @ViewChild("tabla") tabla!: ElementRef<ElementoTablaDatos>;
  abierto = signal<string | null>(null);

  ngAfterViewInit() {
    this.tabla.nativeElement.cargar({ datos, campos, filtros, orden: [{ campo: "fecha", descendente: true }] });
  }

  alTocar(evento: Event) {
    const { registro } = (evento as CustomEvent<DetalleFila>).detail;
    this.abierto.set(String(registro["numero"]));
  }
}
