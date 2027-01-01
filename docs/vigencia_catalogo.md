# Vigencia y presupuestos
- `grupos_partidas`, `subtipos_partidas` y `partidas`: identidad, clasificación y fechas de inicio/fin, sin importes. La vigencia efectiva es la intersección de las tres fechas. Las fechas vacías no limitan el catálogo.
- `presupuesto_base`: un registro por partida y ejercicio, con importe por cargo, meses y activa anual. Al crear una partida, el segundo paso de alta exige este registro, incluso si es cero. El alta se confirma de forma atómica.
- `presupuesto_mensual`: importe previsto de cada mes y origen base/manual. Los cargos base solo se materializan en meses coincidentes con la vigencia. Los ajustes manuales, meses cerrados, anteriores y meses con real registrado no se recalculan por editar fechas del maestro. Los históricos con valores siguen visibles.
- Al crear un ejercicio se copia el presupuesto anual elegido, se añaden las partidas vigentes que no estaban en el origen con previsión cero y se generan los doce meses. La estructura del catálogo no se duplica.
- La opción «Mostrar fuera de vigencia» permite volver a acceder a los elementos históricos.
