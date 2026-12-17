<p align="center"><img src="docs/logo.png" width="112" alt="Logo de Holdpoint"></p>
<h1 align="center">Holdpoint</h1>
<p align="center">Una mira encima de cualquier juego de Windows. Portátil: descomprimes la carpeta y listo.</p>
<p align="center"><a href="https://github.com/gabirz74/holdpoint/releases/latest"><b>Descargar para Windows</b></a></p>

![La biblioteca de miras, el campo de pruebas y el diseño](docs/miras.png)

## Cómo se usa

1. Descarga el ZIP de la [última versión](https://github.com/gabirz74/holdpoint/releases/latest) y **extráelo entero**.
2. Abre `Holdpoint.exe`. No instala nada.
3. Elige una mira. `F8` la muestra o la oculta, también dentro del juego.

La primera vez Windows puede avisar de que «protegió su PC», porque el programa no lleva una firma digital de pago. Pulsa **Más información** y **Ejecutar de todas formas**.

Si no ves la mira en el juego, ponlo en **ventana sin bordes** o **pantalla completa en ventana**. En pantalla completa exclusiva Windows no deja dibujar nada encima.

## Qué hace

- **40 miras incluidas**: cruces, puntos, círculos, T, X, flecha, francotirador y más. Las de «Más usadas» parten de [datos de profesionales y de estilos clásicos](docs/MIRAS.md).
- **Editor**: ancho, altura, grosor, hueco, giro, brazos, punto, círculo, flecha, contorno, color y opacidad. Parte de cero o de cualquier mira incluida.
- **Centro exacto**: calcula el centro de tu pantalla en píxeles reales, sea cual sea la resolución o el escalado de Windows.
- **Posición libre**: muévela con los botones, con las flechas del teclado, con números o arrastrando. Funciona con varias pantallas.
- **Campo de pruebas en primera persona**: cinco entornos reales en 360° con dianas de acero en 3D, algunas en movimiento. Mira alrededor, dispara y acerca con el botón derecho, en la ventana o a pantalla completa.
- **Códigos**: copia una mira como texto y pásasela a quien quieras.
- **Atajos configurables** para mostrarla, cambiarla o centrarla sin salir del juego.

![Dentro del campo de pruebas](docs/campo.png)

## Todo en su carpeta

Las miras y los ajustes se guardan en `datos`, junto al programa. Copia la carpeta a otro ordenador o a un USB y lo tendrás todo. Para quitar Holdpoint, sal del programa y borra la carpeta.

## Juegos online

Holdpoint es una ventana transparente que deja pasar los clics. No modifica el juego, no lee su memoria y no se conecta a internet. Aun así, algunos juegos competitivos prohíben cualquier mira externa: consulta sus normas antes de usarla en partidas clasificatorias.

## Si vienes de Cruceta 1.0

Holdpoint es el nuevo nombre de Cruceta. Copia tu carpeta `datos` antigua dentro de la de Holdpoint y tendrás tus miras y ajustes. Los códigos que empiezan por `CRU1-` siguen valiendo.

## Desarrollo

Hace falta Node 24 o posterior.

```bash
npm install
npm start          # abre la app
npm test           # pruebas de la lógica
npm run package    # crea dist/Holdpoint y el ZIP de Windows
npm run e2e        # en Windows: prueba la carpeta ya empaquetada
```

Cada cambio se compila y se prueba en Windows con GitHub Actions: la prueba captura el escritorio y mide dónde cae la mira con escalados del 100 % al 200 %.

Hecha con [Electron](https://www.electronjs.org) y [three.js](https://threejs.org). Entornos de [Poly Haven](https://polyhaven.com) (CC0). Tipografía [Geist](https://vercel.com/font) (licencia OFL). Código con licencia [MIT](LICENSE).
