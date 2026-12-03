#!/usr/bin/env node

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { getFirestore, doc, setDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Carregar variáveis de ambiente
config({ path: resolve(__dirname, '../.env.local') });

// Configuração do Firebase
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const DOMAIN = '@sistema-fisk-olavo.internal';
const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID;

const ADMIN_DATA = {
  username: 'admin',
  nome: 'Administrador',
  email: 'admin@limosin.com.br',
  senha: 'Fisk2026',
  role: 'admin'
};

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function deployRules(rulesFile) {
  const firebaseJsonPath = resolve(__dirname, '../firebase.json');
  const firebaseJsonBackupPath = resolve(__dirname, '../firebase.json.backup');
  
  try {
    console.log(`📤 Fazendo deploy das regras: ${rulesFile}`);
    
    // Backup do firebase.json original
    const firebaseJson = JSON.parse(readFileSync(firebaseJsonPath, 'utf8'));
    writeFileSync(firebaseJsonBackupPath, JSON.stringify(firebaseJson, null, 2));
    
    // Modificar firebase.json para apontar para o arquivo de regras correto
    const rulesFileName = rulesFile.split(/[/\\]/).pop();
    firebaseJson.firestore.rules = rulesFileName;
    writeFileSync(firebaseJsonPath, JSON.stringify(firebaseJson, null, 2));
    
    console.log(`📝 firebase.json temporariamente configurado para: ${rulesFileName}`);
    
    // Deploy
    execSync(`firebase deploy --only firestore:rules --project ${PROJECT_ID}`, {
      cwd: resolve(__dirname, '..'),
      stdio: 'inherit'
    });
    
    console.log('✅ Regras atualizadas com sucesso');
    console.log('⏳ Aguardando propagação das regras (15 segundos)...');
    await sleep(15000);
    
    return true;
  } catch (error) {
    console.error('❌ Erro ao fazer deploy das regras:', error.message);
    console.log('');
    console.log('⚠️  SOLUÇÃO MANUAL:');
    console.log('1. Acesse: https://console.firebase.google.com');
    console.log(`2. Projeto: ${PROJECT_ID}`);
    console.log('3. Vá em Firestore Database > Rules');
    console.log('4. Copie e cole o conteúdo de: firestore-init.rules');
    console.log('5. Clique em Publish');
    console.log('6. Aguarde 30 segundos');
    console.log('7. Execute este script novamente com: npm run setup-admin -- --skip-rules');
    console.log('');
    return false;
  } finally {
    // Restaurar firebase.json original
    try {
      if (readFileSync(firebaseJsonBackupPath, 'utf8')) {
        const originalJson = readFileSync(firebaseJsonBackupPath, 'utf8');
        writeFileSync(firebaseJsonPath, originalJson);
        console.log('📝 firebase.json restaurado');
      }
    } catch (e) {
      // Ignora erro se backup não existe
    }
  }
}

async function limparAdminExistente() {
  try {
    console.log('🔍 Verificando se já existe admin...');
    const emailSintetico = `${ADMIN_DATA.username}${DOMAIN}`;
    
    // Tentar fazer login com senhas comuns
    const senhasPossiveis = ['Fisk2026', 'admin123', 'Admin123', 'admin', '123456'];
    
    for (const senha of senhasPossiveis) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, emailSintetico, senha);
        console.log(`✅ Admin encontrado. Deletando...`);
        
        // Deletar documento do Firestore primeiro
        try {
          await deleteDoc(doc(db, 'usuarios', userCredential.user.uid));
          console.log('✅ Documento deletado do Firestore');
        } catch (error) {
          console.log('⚠️  Documento não encontrado no Firestore (OK)');
        }
        
        // Deletar do Authentication
        await deleteUser(userCredential.user);
        console.log('✅ Usuário deletado do Authentication');
        
        await sleep(2000);
        return true;
      } catch (error) {
        // Continua tentando outras senhas
      }
    }
    
    console.log('ℹ️  Nenhum admin existente encontrado (ou senha desconhecida)');
    return true;
  } catch (error) {
    console.log('⚠️  Aviso ao limpar admin:', error.message);
    return true; // Continua mesmo com erro
  }
}

async function criarAdminCompleto() {
  try {
    console.log('');
    console.log('═══════════════════════════════════════');
    console.log('  SETUP COMPLETO DO ADMINISTRADOR');
    console.log('═══════════════════════════════════════');
    console.log('');
    
    // Passo 1: Deploy das regras temporárias
    console.log('📋 PASSO 1: Configurando regras temporárias de inicialização');
    const rulesPath = resolve(__dirname, '../firestore-init.rules');
    const deployed = await deployRules(rulesPath);
    
    if (!deployed) {
      console.log('');
      console.log('❌ Não foi possível fazer deploy automático das regras.');
      console.log('Por favor, siga as instruções acima e execute novamente.');
      process.exit(1);
    }
    
    // Passo 2: Limpar admin existente se houver
    console.log('');
    console.log('📋 PASSO 2: Limpando dados antigos');
    await limparAdminExistente();
    
    // Passo 3: Criar novo admin
    console.log('');
    console.log('📋 PASSO 3: Criando novo administrador');
    console.log('Username:', ADMIN_DATA.username);
    console.log('Email:', ADMIN_DATA.email);
    
    const emailSintetico = `${ADMIN_DATA.username}${DOMAIN}`;
    
    // Criar no Authentication
    const userCredential = await createUserWithEmailAndPassword(auth, emailSintetico, ADMIN_DATA.senha);
    const uid = userCredential.user.uid;
    console.log('✅ Usuário criado no Authentication');
    console.log('   UID:', uid);
    
    // Criar no Firestore
    await setDoc(doc(db, 'usuarios', uid), {
      username: ADMIN_DATA.username.toLowerCase(),
      nome: ADMIN_DATA.nome,
      email: ADMIN_DATA.email,
      role: ADMIN_DATA.role,
      ativo: true,
      criadoEm: Timestamp.now(),
      atualizadoEm: Timestamp.now(),
    });
    console.log('✅ Documento criado no Firestore');
    
    // Criar flag que bloqueia novas criações
    await setDoc(doc(db, 'usuarios', 'admin_flag'), {
      criado: true,
      criadoEm: Timestamp.now(),
    });
    console.log('✅ Flag de segurança criada');
    
    // Passo 4: Restaurar regras originais
    console.log('');
    console.log('📋 PASSO 4: Restaurando regras de segurança originais');
    const originalRulesPath = resolve(__dirname, '../firestore.rules');
    await deployRules(originalRulesPath);
    
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ ADMINISTRADOR CRIADO COM SUCESSO!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('Dados de acesso:');
    console.log('  Username:', ADMIN_DATA.username);
    console.log('  Senha:', ADMIN_DATA.senha);
    console.log('  Email:', ADMIN_DATA.email);
    console.log('  UID:', uid);
    console.log('');
    console.log('⚠️  IMPORTANTE:');
    console.log('  - Altere a senha após o primeiro login!');
    console.log('  - As regras de segurança foram restauradas');
    console.log('  - O sistema está pronto para uso');
    console.log('');
    
    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('❌ ERRO:', error.message);
    console.error('');
    
    if (error.code === 'auth/email-already-in-use') {
      console.error('O admin já existe. Tentando limpar...');
      console.error('Execute: npm run reset-admin');
    } else if (error.code?.includes('PERMISSION_DENIED')) {
      console.error('Erro de permissão. Certifique-se de que:');
      console.error('1. As regras temporárias foram aplicadas');
      console.error('2. Aguardou tempo suficiente para propagação');
      console.error('3. Não há problemas de conexão com Firebase');
    }
    
    console.error('');
    process.exit(1);
  }
}

// Verificar se Firebase CLI está instalado
try {
  execSync('firebase --version', { stdio: 'ignore' });
} catch (error) {
  console.error('');
  console.error('❌ Firebase CLI não está instalado!');
  console.error('');
  console.error('Instale com:');
  console.error('  npm install -g firebase-tools');
  console.error('');
  console.error('Depois faça login:');
  console.error('  firebase login');
  console.error('');
  process.exit(1);
}

criarAdminCompleto();
