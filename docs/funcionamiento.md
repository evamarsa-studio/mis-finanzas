# Funcionamiento de la app

## Inicio
Se muestran saldos registrados por cuenta, gastos pendientes, dinero libre (saldo de cuentas de pagos menos gastos pendientes), presupuestos de disfrute y aportaciones a ahorro. No se reserva un margen mínimo.

## Presupuesto
Cada ejercicio tiene su propio presupuesto base. Los meses de aplicación son explícitos y pueden seleccionarse individualmente. El presupuesto mensual se genera a partir del base, conservando los meses cerrados y, por defecto, los ajustes manuales. Los ingresos y gastos reales se obtienen del histórico de movimientos.

## Movimientos
Un gasto se anota una vez, asociado a su partida y cuenta. Los gastos con varios tiques se acumulan automáticamente. El traspaso entre cuentas es un único movimiento con origen y destino, y no cuenta como gasto o ingreso. Su registro no ejecuta ningún movimiento bancario.

## Cierre
Cierra un mes tras revisar todos los recibos y movimientos. Se bloquean sus presupuestos y movimientos hasta reabrirlo. El cierre no es necesario para calcular saldos; sí para consolidar la desviación de ahorro real.

## Proyecciones
La proyección usa los gastos previstos y los ingresos presupuestados que faltan por cobrar; presupone el traspaso de todo el sobrante a ahorro. Las cifras estimadas no son compromisos bancarios ni garantías. Los gastos extraordinarios no presupuestados reducen el saldo real al registrarse.

## Instalación
Desde Safari en iPhone, abrir la URL de GitHub Pages, pulsar Compartir y Añadir a pantalla de inicio. Se cachea el código estático; registrar o editar datos necesita conexión.
