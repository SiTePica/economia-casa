# Economía de casa (versión con Supabase)

La web es estática (sin instalar nada ni compilar): `index.html` más las carpetas `css/` y `js/`. Los datos se guardan en Supabase, en el proyecto **economia-casa** de tu cuenta (región París).

## Estructura del código

| Archivo | Qué contiene |
| --- | --- |
| `index.html` | La página: cabecera, pestañas y huecos donde se pinta cada pantalla. |
| `css/estilos.css` | Todos los estilos. |
| `js/calculos.js` | La lógica del dinero: reparto de la nómina, parte de cada uno en lo común, recurrentes, huchas y objetivos. Funciones puras, con tests. |
| `js/estado.js` | Estado de la app, nombres, categorías y formato de importes y fechas. |
| `js/vistas.js` | Las pantallas: Resumen, Movimientos, Ahorros, Recurrentes y Ajustes. |
| `js/formularios.js` | Guardar y borrar, formularios y botones. |
| `js/paginas.js` | Lee los datos de 1000 en 1000 filas, porque Supabase no devuelve más de 1000 por consulta. Con tests. |
| `js/supabase.js` | Conexión con Supabase, carga de datos, tiempo real y login. |

Los scripts se cargan en ese orden desde `index.html` y comparten las mismas variables, así que el orden importa.

## Tests

Con [Node.js](https://nodejs.org) 20 o más nuevo, sin instalar nada más:

```sh
npm test
```

Prueban `js/calculos.js` y `js/paginas.js`. Si cambias cómo se calcula algo, añade o ajusta su test en `tests/calculos.test.js`.

## Cómo funciona la seguridad

- Cada uno entra con su email y una contraseña. Las cuentas son de vuestra web, no de Claude.
- La web admite varias casas (`hogares`). Cada email de la tabla `miembros` pertenece a una casa, y solo ve y cambia los datos de esa casa.
- Cualquier otro email puede crear una cuenta, pero no verá nada.
- La tabla `docs` tiene seguridad por filas (RLS): cada operación comprueba la casa de quien ha entrado, y un trigger pone siempre esa casa al escribir, así que nadie puede escribir en otra.
- La clave que va dentro de `index.html` es la clave **publicable**. Está hecha para ir en el navegador. Lo que protege los datos son el login y las reglas RLS. Nunca pongas en la web la clave `service_role` ni la secreta.

## Publicarla gratis en GitHub Pages

1. Crea un repositorio nuevo en GitHub, por ejemplo `economia-casa`.
2. Sube a la raíz del repositorio `index.html`, `.nojekyll` y las carpetas `css/` y `js/`. Sin las carpetas la web sale en blanco.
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

El SQL completo está en `base-de-datos/esquema.sql`.


- `hogares (id, nombre, persona1, persona2)`: cada casa y los nombres de sus dos personas.
- `miembros (email, nombre, hogar_id)`: quién puede entrar y en qué casa.
- `docs (hogar_id, col, id, data jsonb, updated_at, updated_by)`: todos los datos, separados por casa. `col` puede ser ingresos, gastos, ahorros, deudas, pagos o config.

### Añadir otra casa

En el SQL Editor de Supabase:

```sql
with h as (
  insert into hogares (nombre, persona1, persona2)
  values ('Ana y Pablo', 'Ana', 'Pablo') returning id
)
insert into miembros (email, nombre, hogar_id)
select e, n, h.id from h, (values ('ana@ejemplo.com','Ana'), ('pablo@ejemplo.com','Pablo')) v(e, n);
```
- Realtime activado en `docs`: si uno apunta algo, al otro le aparece al momento.
