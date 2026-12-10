import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldPath } from 'firebase-admin/firestore';
import { build } from 'esbuild';

// Dry-run por padrão; escrita está restrita ao emulador.
const projectIndex = process.argv.indexOf('--project');
const projectId = projectIndex < 0 ? '' : process.argv[projectIndex + 1];
const aplicar = process.argv.includes('--apply');
if (!projectId || projectId.startsWith('--')) throw new Error('Informe --project ID_DO_PROJETO.');
if (aplicar && !process.env.FIRESTORE_EMULATOR_HOST) throw new Error('--apply somente é permitido no emulador.');
const built = await build({ entryPoints: ['src/utils/classificacaoCobranca.ts'], bundle: true, write: false, platform: 'node', format: 'esm' });
const { classeCobranca } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].contents).toString('base64')}`);
const app = initializeApp({ projectId, ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }) });
const db = getFirestore(app);
let cursor;
let analisadas = 0;
let alteradas = 0;
for (;;) {
  let consulta = db.collection('despesas').orderBy(FieldPath.documentId()).limit(200);
  if (cursor) consulta = consulta.startAfter(cursor);
  const pagina = await consulta.get();
  if (pagina.empty) break;
  for (const documento of pagina.docs) {
    analisadas++;
    const atual = documento.data();
    if (atual.classeCobranca === classeCobranca(atual)) continue;
    if (aplicar) {
      const alterou = await db.runTransaction(async tx => {
        const recente = await tx.get(documento.ref);
        if (!recente.exists) return false;
        const dados = recente.data();
        const classe = classeCobranca(dados);
        if (dados.classeCobranca === classe) return false;
        tx.update(documento.ref, { classeCobranca: classe });
        return true;
      });
      if (!alterou) continue;
    }
    alteradas++;
  }
  cursor = pagina.docs[pagina.docs.length - 1];
}
console.log(JSON.stringify({ modo: aplicar ? 'emulador' : 'dry-run', analisadas, alteradas }));
