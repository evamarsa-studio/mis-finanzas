# Funcionamiento de la app

## Inicio
Se muestran saldos registrados por cuenta, gastos pendientes, dinero libre (saldo de pagos o inicio previsto, más ingresos pendientes, menos gastos pendientes), presupuestos de disfrute y aportaciones a ahorro. No se reserva un margen mínimo.

## Presupuesto
Cada ejercicio tiene su propio presupuesto base. Los meses de aplicación son explícitos y pueden seleccionarse individualmente. El presupuesto mensual se genera a partir del base, conservando los meses cerrados y, por defecto, los ajustes manuales. Los ingresos y gastos reales se obtienen del histórico de movimientos.

## Movimientos
Un gasto se anota una vez, asociado a su partida y cuenta. Los gastos con varios tiques se acumulan automáticamente. El traspaso entre cuentas es un único movimiento con origen y destino, y no cuenta como gasto o ingreso. Su registro no ejecuta ningún movimiento bancario. En Inicio, el resumen de entradas y salidas añade a los ingresos y gastos reales los traspasos desde/hacia ahorro, respectivamente. Los traspasos no se duplican como ingresos o gastos de la economía.

## Cierre
Cierra un mes tras revisar todos los recibos y movimientos. Se bloquean sus presupuestos y movimientos hasta reabrirlo. El cierre no es necesario para calcular saldos ni la desviación de ahorro: en los meses abiertos las cifras reales y la desviación se muestran como provisionales.

## Proyecciones
La proyección usa los gastos previstos y los ingresos presupuestados que faltan por cobrar; presupone el traspaso de todo el sobrante a ahorro. Las cifras estimadas no son compromisos bancarios ni garantías. Los gastos extraordinarios no tienen presupuesto editable; reducen el saldo real al registrarse. Las monedas registran un pago o cobro directamente en el real; se propone el importe pendiente cuando lo hay. El lápiz abre los campos de previsto y real: se guardan por separado para no modificar uno al guardar el otro, y el real existente se puede corregir sin duplicar movimientos. Se puede elegir un tique individual, cuenta y fecha. Los filtros Todas, Pendientes y Disfrute conservan las mismas acciones. Pendientes muestra solo gastos con importe pendiente positivo; Disfrute incluye disfrute y variables. En Configuración, los presupuestos mensual y base separan ingresos de gastos. Los totales de Inicio suman el real registrado y el importe previsto aún pendiente, sin duplicar lo pagado.

## Instalación
Desde Safari en iPhone, abrir la URL de GitHub Pages, pulsar Compartir y Añadir a pantalla de inicio. Se cachea el código estático; registrar o editar datos necesita conexión.

Todos los ingresos presupuestados, incluidas las pagas extras y el bonus, se suman a la cuenta de pagos prevista de cada mes. Si el mes anterior está cerrado, se añade su saldo de pagos real. El grupo «Ingresos para ahorro» no deduce por adelantado ningún importe: los traspasos solo cuentan como salida de pagos cuando se registran realmente. Durante el mes abierto se parte del saldo real y se añaden solo los ingresos pendientes para no duplicar cobros. En Inicio la cuenta de ahorro siempre muestra el saldo registrado, nunca la proyección; solo cambia al registrar movimientos reales que afectan a dicha cuenta. La evolución y las previsiones de ahorro se consultan exclusivamente en la pestaña Ahorro.

El presupuesto muestra todos los ingresos juntos. Por claridad visual, supermercado y gasolina aparecen con gastos fijos; los demás variables aparecen con gastos extraordinarios. Se conserva la clasificación original para presupuesto, filtros y cuentas de registro. Deuda va después de Ingresos, antes de Gastos fijos. El resumen del mes muestra ingresos positivos en verde, gastos con signo menos en rojo (incluidos los registrados), ceros en tono neutro y el resultado en tamaño destacado, verde si es positivo y rojo si es negativo. Las retiradas de ahorro se muestran con signo menos.

El objetivo de ahorro se distingue en azul por ser una previsión; las cantidades aportadas positivas se muestran en verde y las retiradas con signo menos en rojo. Ahorro neto real y Resultado del mes comparten un recuadro con fondo y borde según su signo.

En cada tarjeta de Presupuesto, Ordenar activa las flechas de subir y bajar. Guardar persiste el nuevo orden en el campo orden de las partidas maestras y se aplica a todos los meses y ejercicios. No cambia ni los importes ni la clasificación. Si se usa un filtro, las partidas ocultas conservan sus posiciones relativas.

El encabezado de Presupuesto presenta dos tarjetas, Ingresos y Gastos, con el total mensual previsto, real y pendiente. Los gastos se muestran con signo menos solo a efectos de presentación, como en Inicio.

Debajo de las dos tarjetas de Presupuesto, el resultado previsto inicial compara ingresos y gastos presupuestados. Al registrar movimientos o traspasos, se muestra el resultado actualizado (real registrado más pendientes), junto al resultado inicial si son distintos. Los traspasos entre pagos y otras cuentas aparecen como filas automáticas, con previsto cero y real calculado desde el histórico, sin duplicar movimientos. En Inicio se muestra el saldo inicial de pagos para explicar la diferencia entre el resultado mensual y el dinero libre.
