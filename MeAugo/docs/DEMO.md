# Demostración de MeAugo

## Catálogo local

Abre [el catálogo público](http://localhost/cuerpos-de-agua) para recorrer los nueve departamentos. Una ficha muestra los valores disponibles, el historial, las gráficas y el artículo asociado. El panel administrativo y técnico está en [localhost/admin/](http://localhost/admin/).

## Flujo de escritura y persistencia

```powershell
npm run test:e2e -- --capturas
```

Playwright crea una comunidad y un cuerpo con galería, programa una salida y asigna al técnico. El técnico registra 5 NTU y usa ancho 5 m, profundidad 1,5 m y velocidad 0,8 m/s. El caso comprueba el caudal de 6 m³/s. El administrativo observa y publica el muestreo. El visitante consulta la galería, el historial y la evidencia publicada. El recorrido usa un Compose y volúmenes temporales.

## Alta disponibilidad y CI/CD

```powershell
node scripts/verificar-infra.mjs --replica
```

La comprobación registra qué réplica respondió, detiene A, comprueba que B mantiene el portal y vuelve a habilitar ambas. Los escenarios académico correcto y con fallo de prueba están en la [guía de defensa](DEFENSA.md#demostración).
