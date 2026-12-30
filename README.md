# Chato Taller — registro de trabajos

Aplicación web en español para asignar trabajos a técnicos y registrar su finalización con nombre, celular, ubicación y fotos de la actividad.

## Uso

Abre `index.html` en un navegador moderno. En **Trabajos asignados**, crea un trabajo con su ubicación y fecha programada. Cuando la actividad termine, selecciona **Reportar trabajo**, completa los datos del técnico y agrega fotos si es necesario. El botón de ubicación registra coordenadas GPS si el navegador concede permiso; también se puede escribir la dirección manualmente.

Al guardar un reporte, el trabajo desaparece automáticamente de los pendientes y su información queda disponible en **Reportes realizados**. Los datos se conservan en el almacenamiento local del navegador en el dispositivo donde se usa la aplicación. No hay servidor ni sincronización entre dispositivos.

Las fotos deben ser JPG, PNG o WEBP, de hasta 5 MB cada una y un máximo de cuatro por reporte. El espacio disponible depende del navegador y del dispositivo; si se llena, la aplicación avisa y conserva el trabajo pendiente.
