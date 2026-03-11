# POLYSCAN — Polymarket Trading Dashboard

Dashboard de análisis de oportunidades en Polymarket. Detecta arbitraje y mercados con valor.

## Setup (5 minutos)

```bash
# 1. Instalar dependencias
npm install

# 2. Correr en desarrollo
npm run dev
```

Abre automáticamente en http://localhost:3000

## Qué hace

- Trae los 50 mercados con más volumen de Polymarket en tiempo real
- Detecta arbitraje: cuando la suma de outcomes < 100%, hay spread capturables
- Muestra volumen, liquidez y spread por mercado
- Refresh automático cada 30 segundos
- Click en cualquier fila para ver el detalle y el botón "OPERAR" directo a Polymarket

## Señales

- 🔥 ARBITRAJE: spread > 4% (operá todos los outcomes para ganancia garantizada)
- ⚡ VALOR: spread 1-4% (mercado posiblemente mispriceado)
- · NEUTRO: mercado eficiente

## Stack

- React 18 + Vite
- API: Polymarket Gamma API (pública, sin auth)
- Sin backend, todo corre en el browser

## Próximos pasos

- [ ] Alertas por Telegram cuando aparece un arbitraje > X%
- [ ] Historial de oportunidades detectadas
- [ ] Auto-ejecución vía CLOB API (requiere wallet Polygon + USDC)
