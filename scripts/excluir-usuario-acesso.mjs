#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { initializeApp, applicationDefault, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const argumento = nome => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : undefined; };
const projectId = argumento('--project');
const adminUid = argumento('--admin');
const targetUid = argumento('--uid');
if (!projectId || !adminUid || !targetUid || projectId.startsWith('--') || adminUid.startsWith('--') || targetUid.startsWith('--')) {
  console.error('Uso: npm run excluir-usuario -- --project ID_DO_PROJETO --admin UID_ADMIN --uid UID_USUARIO');
  process.exit(1);
}
if (adminUid === targetUid) {
  console.error('A exclusão do próprio acesso é proibida.');
  process.exit(1);
}
const authEmulator = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);
const firestoreEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
if (authEmulator !== firestoreEmulator || (authEmulator && !projectId.startsWith('demo-'))) {
  console.error('Use ambos os emuladores com um projeto demo-, ou nenhum emulador.');
  process.exit(1);
}

const app = initializeApp({ credential: applicationDefault(), projectId });
const auth = getAuth(app);
const db = getFirestore(app);
const adminRef = db.collection('usuarios').doc(adminUid);
const targetRef = db.collection('usuarios').doc(targetUid);
const auditRef = db.collection('auditoriaOperacoes').doc(`exclusaoUsuario_${targetUid}`);
try {
  const [admin, target, authAdmin] = await Promise.all([adminRef.get(), targetRef.get(), auth.getUser(adminUid)]);
  if (!admin.exists || admin.data().role !== 'admin' || admin.data().ativo !== true || authAdmin.disabled) throw new Error('O UID informado não corresponde a um administrador ativo.');
  if (!target.exists) throw new Error('Documento do usuário não encontrado.');
  if (target.data().role !== 'funcionario') throw new Error('Este procedimento aceita apenas contas de funcionários; contas administrativas exigem revisão manual.');
  console.log(`Projeto: ${projectId}\nConta: ${target.data().username || targetUid}\nUID: ${targetUid}\nA conta será inativada e removida do Authentication e do Firestore. Os documentos financeiros não serão alterados.`);
  if (!stdin.isTTY) throw new Error('A confirmação exige terminal interativo.');
  const entrada = createInterface({ input: stdin, output: stdout });
  const resposta = await entrada.question(`Digite EXCLUIR ${targetUid} para confirmar: `);
  entrada.close();
  if (resposta !== `EXCLUIR ${targetUid}`) throw new Error('Operação cancelada; nenhum dado foi alterado.');

  // Inativar primeiro protege a aplicação se o processo for interrompido.
  await db.runTransaction(async transaction => {
    const [adminAtual, alvoAtual] = await Promise.all([transaction.get(adminRef), transaction.get(targetRef)]);
    if (!adminAtual.exists || adminAtual.data().role !== 'admin' || adminAtual.data().ativo !== true || !alvoAtual.exists || alvoAtual.data().role !== 'funcionario') throw new Error('O administrador ou o usuário mudou durante a operação.');
    transaction.update(targetRef, { ativo: false, atualizadoEm: FieldValue.serverTimestamp(), atualizadoPor: adminUid, exclusaoPendente: true });
    transaction.set(auditRef, { operacao: 'exclusao_usuario', alvoUid: targetUid, iniciadoPor: adminUid, iniciadoEm: FieldValue.serverTimestamp(), estado: 'iniciada' }, { merge: true });
  });
  try {
    await auth.deleteUser(targetUid);
  } catch (error) {
    if (error?.code !== 'auth/user-not-found') throw error;
  }
  await db.runTransaction(async transaction => {
    const alvo = await transaction.get(targetRef);
    if (alvo.exists && (alvo.data().role !== 'funcionario' || alvo.data().ativo !== false || alvo.data().exclusaoPendente !== true)) throw new Error('A conta foi removida do Authentication, mas o documento mudou. Revise o Firestore manualmente.');
    if (alvo.exists) transaction.delete(targetRef);
    transaction.set(auditRef, { estado: 'concluida', concluidoEm: FieldValue.serverTimestamp() }, { merge: true });
  });
  console.log('Conta removida do Authentication e do Firestore. Histórico financeiro preservado.');
} catch (error) {
  console.error(`Operação não concluída: ${error instanceof Error ? error.message : 'erro desconhecido'}`);
  console.error('Se a exclusão já foi iniciada, verifique a conta inativa e execute novamente o mesmo comando para concluir.');
  process.exitCode = 1;
} finally {
  await deleteApp(app);
}
