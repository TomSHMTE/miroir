// Fabrique les niveaux sans fin en arrière-plan, pour que le jeu reste fluide.
import { endless } from './infini.js';
onmessage = e => { try { postMessage({ id: e.data, level: endless(e.data) }); } catch (err) { postMessage({ id: e.data, error: String(err) }); } };
