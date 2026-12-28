# Gaellemuun

Een 3D-openwereldspel in de browser dat zich afspeelt in Genemuiden. Eigen spel met eigen personages, auto's, winkels en opdrachten. Geschreven in gewone JavaScript met WebGL2, zonder bibliotheken of bouwstap.

## Spelen

Zet GitHub Pages aan (Settings > Pages > Deploy from a branch > `main` / root) en open `https://<gebruikersnaam>.github.io/Gaellemuun/`.
Op een telefoon kun je het spel via "Zet op beginscherm" als app installeren. Alle bestanden blijven daarna op het toestel staan.

Lokaal: `python3 -m http.server` in deze map en open `http://localhost:8000`.

## Besturing

| | Computer | Telefoon |
|---|---|---|
| Lopen, rijden | WASD | links slepen, Gas en Rem |
| Kijken | muis | rechts slepen |
| Instappen, deur, kopen, slapen | E | In / Open / Koop |
| Slaan of schieten | klik | Sla / Schiet |
| Wapen wisselen | Q of 1 t/m 6 | tik op de wapennaam |
| Kaart, pauze | M, P | tik op het kaartje, Pauze |

## Bestanden

| Bestand | Inhoud |
|---|---|
| `engine.js` | tekenen: licht, schaduw, water, materialen |
| `wereld.js` | de kaart, straten, huizen, garages en winkels |
| `kaart-data.js`, `echt.js` | het echte Genemuiden: panden, daken, wegen, water en bomen uit open data, en de gebouwen die daaruit ontstaan |
| `bodem.webp` | kleur en soort van de grond, afgeleid van de luchtfoto |
| `gebouwen.js`, `natuur.js`, `autos.js`, `figuren.js`, `wapens.js` | modellen |
| `binnen.js` | interieurs, gemaakt zodra je bij een deur staat |
| `spel.js` | besturing, verkeer, politie, opdrachten, opslaan |
| `mens/`, `figuren-data.js` | mensen en opgenomen bewegingen uit Microsoft Rocketbox (MIT, zie `LICENTIE-ROCKETBOX.txt`) |
| `geluid.js` | motoren, banden, voetstappen, sirenes, vogels en de kerkklok, ter plekke opgewekt |
| `lucht/` | vijf luchten, bewerkt uit HDRI's van Poly Haven (CC0) |
| `tex/` | gebakken materialen (kleur, reliëf) |
| `sw.js` | bewaart het spel op het toestel; verhoog `VERSIE` bij elke update |

Plek, vorm, hoogte, nokrichting en dakkleur van de huizen en het stratenplan komen uit open data van Kadaster, Rijkswaterstaat en PDOK. Gevels (ramen, deuren, steenkleur) zijn geschat. Je kunt ook een eigen bestand van OpenStreetMap inladen (© OpenStreetMap-bijdragers).
