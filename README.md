<p align="center"><img src="docs/logo.png" width="112" alt="Logo de Cruceta"></p>
<h1 align="center">Cruceta</h1>
<p align="center">Una mira encima de cualquier juego de Windows. Portátil: descomprimes la carpeta y listo.</p>
<p align="center"><a href="https://github.com/gabirz74/cruceta/releases/latest"><b>Descargar para Windows</b></a></p>

![La lista de miras junto a la zona de pruebas](docs/miras.png)

## Cómo se usa

1. Descarga el ZIP de la [última versión](https://github.com/gabirz74/cruceta/releases/latest) y **extráelo entero**.
2. Abre `Cruceta.exe`. No instala nada.
3. Elige una mira. `F8` la muestra o la oculta, también dentro del juego.

La primera vez Windows puede avisar de que «protegió su PC», porque el programa no lleva una firma digital de pago. Pulsa **Más información** y **Ejecutar de todas formas**.

Si no ves la mira en el juego, ponlo en **ventana sin bordes** o **pantalla completa en ventana**. En pantalla completa exclusiva Windows no deja dibujar nada encima.

## Qué hace

- **40 miras incluidas**: cruces, puntos, círculos, T, aspa, flecha, francotirador y más. Las de «Más usadas» parten de [datos de profesionales y de estilos clásicos](docs/MIRAS.md).
- **Editor**: ancho, altura, grosor, hueco, giro, brazos, punto, círculo, flecha, contorno, color y opacidad. Parte de cero o de cualquier mira incluida.
- **Centro exacto**: calcula el centro de tu pantalla en píxeles reales, sea cual sea la resolución o el escalado de Windows.
- **Posición libre**: muévela con la cruceta, con las flechas del teclado, con números o arrastrando. Funciona con varias pantallas.
- **Zona de pruebas**: cuatro paisajes para ver si la mira se distingue. Mueve el ratón para girar la cámara y dispara a las dianas.
- **Códigos**: copia una mira como texto y pásasela a quien quieras.
- **Atajos configurables** para mostrarla, cambiarla o centrarla sin salir del juego.

![El editor de miras](docs/editor.png)
![El ajuste de posición](docs/posicion.png)

## Todo en su carpeta

Las miras y los ajustes se guardan en `datos`, junto al programa. Copia la carpeta a otro ordenador o a un USB y lo tendrás todo. Para quitar Cruceta, sal del programa y borra la carpeta.

## Juegos online

Cruceta es una ventana transparente que deja pasar los clics. No modifica el juego, no lee su memoria y no se conecta a internet. Aun así, algunos juegos competitivos prohíben cualquier mira externa: consulta sus normas antes de usarla en partidas clasificatorias.

## Desarrollo

Hace falta Node 24 o posterior.

```bash
npm install
npm start          # abre la app
npm test           # pruebas de la lógica
npm run package    # crea dist/Cruceta y el ZIP de Windows
npm run e2e        # en Windows: prueba la carpeta ya empaquetada
```

Cada cambio se compila y se prueba en Windows con GitHub Actions: la prueba captura el escritorio y mide dónde cae la mira con escalados del 100 % al 200 %.

Hecha con [Electron](https://www.electronjs.org). Tipografía [M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c) (licencia OFL). Código con licencia [MIT](LICENSE).
