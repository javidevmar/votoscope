# Archivos

- [Ingesta de elecciones (ficheros .DAT)](election-ingestion.md)
- [Arquitectura general y flujo de datos](overview.md) - Votoscope en dos piezas —ingestador Python y web Next.js— alrededor de un pipeline medallón bronce→plata→oro sobre PostgreSQL, con fronteras estrictas de escritura y lectura.
- [Identidad de partido y catálogo curado](party-identity.md) - Cómo las etiquetas de partido de los ficheros electorales y de la página de sondeos se resuelven a filas estables de `silver.party` mediante normalización, un catálogo TOML curado y un resolver compartido.
- [Ingesta de sondeos desde Wikipedia](poll-ingestion.md)
