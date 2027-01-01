# Acciones rápidas (+)
El menú permite elegir el mes y abrir el registro individual, un lote de pagos/cobros o la redistribución del presupuesto de gasto.

## Registro en lote
- Muestra las partidas pendientes por defecto. Mostrar todas permite anotar compras adicionales y partidas con presupuesto cero.
- No selecciona automáticamente ningún pago o cobro; el importe pendiente es una sugerencia editable.
- Usa cuenta y fecha comunes, con posibilidad de cambiarlas por movimiento.
- Guarda todos los registros en el libro de movimientos en una sola transacción (RPC registrar_movimientos_lote), sin modificar presupuestos.
- Identificadores generados en el cliente permiten reintentar un mismo lote sin duplicar movimientos. Los meses cerrados y futuros no admiten reales.

## Mover presupuesto
- Solo entre partidas de gasto activas en el ejercicio, incluyendo deuda y partidas a cero.
- Importe máximo: previsto menos real registrado (nunca inferior a cero). Permite liberar la diferencia cuando un recibo se ha pagado por menos.
- Se muestran origen/destino y los importes antes y después; se conserva el total de presupuesto de gasto del mes.
- Ambas filas se actualizan de forma atómica como ajustes manuales. Se comprueba que las previsiones mostradas sigan siendo las actuales. No hay movimientos bancarios ni cambios en el presupuesto base o los otros meses.
- Los meses futuros abiertos se pueden reorganizar.
