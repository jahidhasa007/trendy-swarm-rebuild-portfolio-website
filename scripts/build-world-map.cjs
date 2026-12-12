/* Generates public/world-dots.svg and lib/world-map-data.json from dotted-map.
 * Run: node scripts/build-world-map.cjs */
const fs = require('fs')
const path = require('path')
const DottedMap = require('dotted-map').default || require('dotted-map')

const map = new DottedMap({ height: 100, grid: 'diagonal' })
const [, , W, H] = map.getSVG({}).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
const d = map.getPoints().map((p) => `M${+p.x.toFixed(2)} ${+p.y.toFixed(2)}h0`).join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path d="${d}" stroke="#ffffff" stroke-opacity="0.32" stroke-width="0.44" stroke-linecap="round"/></svg>`
fs.writeFileSync(path.join(__dirname, '../public/world-dots.svg'), svg)

const CITIES = {
  dhaka: [23.81, 90.41],
  bangkok: [13.75, 100.5],
  london: [51.51, -0.13],
  dubai: [25.2, 55.27],
  newYork: [40.71, -74.0],
  tokyo: [35.68, 139.69],
  sydney: [-33.87, 151.21],
  sanFrancisco: [37.77, -122.42],
  boston: [42.36, -71.06],
  paris: [48.86, 2.35],
  beijing: [39.9, 116.4],
  bengaluru: [12.97, 77.59],
  saoPaulo: [-23.55, -46.63],
}
const pins = Object.fromEntries(
  Object.entries(CITIES).map(([k, [lat, lng]]) => {
    const p = map.getPin({ lat, lng })
    return [k, { x: +p.x.toFixed(2), y: +p.y.toFixed(2) }]
  }),
)
fs.writeFileSync(path.join(__dirname, '../lib/world-map-data.json'), JSON.stringify({ width: W, height: H, pins }, null, 2) + '\n')
console.log('svg bytes', svg.length, pins)
