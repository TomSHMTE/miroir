// Prépare la version publique du jeu pour l'appli : www/ sans les écrans de test.
// `data-app` coupe dans game.js les adresses ?essais et ?choix et le réglage « Débloquer tous les niveaux ».
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
cpSync('www', 'dist', { recursive: true, filter: f => !/levels-essais\.json$|confidentialite\.html$/.test(f) });
const page = readFileSync('dist/index.html', 'utf8');
if (!page.includes('<html lang="fr">')) throw new Error('Balise <html> introuvable');
writeFileSync('dist/index.html', page.replace('<html lang="fr">', '<html lang="fr" data-app="1">'));
console.log('dist/ prêt');
