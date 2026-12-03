#!/usr/bin/env node

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: resolve(__dirname, '../.env.local') });

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const ADMIN_UID = '6XKNOOnItNZZjuVen7bETjjUiud2';

async function verificarAdmin() {
  console.log('');
  console.log('═══════════════════════════════════════');
  console.log('  VERIFICAÇÃO DO ADMINISTRADOR');
  console.log('═══════════════════════════════════════');
  console.log('');
  
  try {
    console.log('🔍 Buscando admin no Firestore...');
    console.log('UID:', ADMIN_UID);
    console.log('');
    
    const docRef = doc(db, 'usuarios', ADMIN_UID);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      console.log('✅ ADMIN ENCONTRADO NO FIRESTORE!');
      console.log('');
      console.log('Dados armazenados:');
      console.log('  Username:', data.username);
      console.log('  Nome:', data.nome);
      console.log('  Email:', data.email);
      console.log('  Role:', data.role);
      console.log('  Ativo:', data.ativo);
      console.log('  Criado em:', data.criadoEm?.toDate?.() || data.criadoEm);
      console.log('');
      
      // Validar dados
      let tudoOk = true;
      
      if (data.username !== 'admin') {
        console.log('⚠️  Username incorreto! Esperado: "admin", Atual:', data.username);
        tudoOk = false;
      }
      
      if (data.role !== 'admin') {
        console.log('⚠️  Role incorreto! Esperado: "admin", Atual:', data.role);
        tudoOk = false;
      }
      
      if (data.ativo !== true) {
        console.log('⚠️  Usuário inativo! Valor atual:', data.ativo);
        tudoOk = false;
      }
      
      if (tudoOk) {
        console.log('✅ Todos os campos estão corretos!');
        console.log('');
        console.log('Credenciais para login:');
        console.log('  Username: admin');
        console.log('  Senha: Fisk2026');
      }
    } else {
      console.log('❌ ADMIN NÃO ENCONTRADO NO FIRESTORE!');
      console.log('');
      console.log('O documento não existe. Possíveis causas:');
      console.log('  - O script de criação falhou no passo do Firestore');
      console.log('  - As regras de segurança bloquearam a criação');
      console.log('  - O UID está incorreto');
      console.log('');
      console.log('Solução: Execute novamente o setup:');
      console.log('  npm run setup-admin');
    }
    
    console.log('');
  } catch (error) {
    console.error('❌ ERRO ao buscar admin:', error);
    console.error('');
    
    if (error.code === 'permission-denied') {
      console.error('Erro de permissão. As regras do Firestore podem estar bloqueando a leitura.');
    }
  }
  
  process.exit(0);
}

verificarAdmin();
