# Economía de casa (versión con Supabase)

La web es un solo archivo: `index.html`. Los datos se guardan en Supabase, en el proyecto **economia-casa** de tu cuenta (región París).

## Cómo funciona la seguridad

- Cada uno entra con su email y una contraseña. Las cuentas son de vuestra web, no de Claude.
- Solo pueden ver y cambiar datos los emails que están en la tabla `miembros`. Cualquier otro email puede crear una cuenta, pero no verá nada.
- La tabla `docs` tiene seguridad por filas (RLS): cada operación comprueba que tu email está en `miembros`.
- La clave que va dentro de `index.html` es la clave **publicable**. Está hecha para ir en el navegador. Lo que protege los datos son el login y las reglas RLS. Nunca pongas en la web la clave `service_role` ni la secreta.

## Publicarla gratis en GitHub Pages

1. Crea un repositorio nuevo en GitHub, por ejemplo `economia-casa`.
2. Sube `index.html` a la raíz del repositorio.
3. En el repositorio, ve a Settings → Pages y elige desplegar desde la rama `main`, carpeta raíz.
4. En un minuto tendrás la web en `https://TU-USUARIO.github.io/economia-casa/`.

Otra opción es Netlify: arrastras la carpeta a app.netlify.com/drop y la guardas en tu cuenta.

## Paso obligatorio después de publicarla

En Supabase, abre el proyecto economia-casa y ve a Authentication → URL Configuration:

- En **Site URL** pon la dirección de tu web (por ejemplo `https://TU-USUARIO.github.io/economia-casa/`).
- Añade esa misma dirección en **Redirect URLs**.

Así, los enlaces de los emails (confirmar la cuenta, cambiar la contraseña) llevan a vuestra web.

## Primera vez

1. Cada uno abre la web y toca «Es mi primera vez: crear cuenta».
2. Os llegará un email de Supabase para confirmar la cuenta. Abridlo.
3. Volved a la web y entrad con vuestro email y contraseña. El móvil recuerda la sesión.

Consejo: en el móvil, usad «Añadir a pantalla de inicio» para tenerla como una app.

## Estructura de la base de datos

- `miembros (email, nombre)`: quién puede entrar.
- `docs (col, id, data jsonb, updated_at, updated_by)`: todos los datos. `col` puede ser ingresos, gastos, ahorros, deudas, pagos o config.
- Realtime activado en `docs`: si uno apunta algo, al otro le aparece al momento.
