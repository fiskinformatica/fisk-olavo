import { collection, documentId, getDocs, limit, orderBy, query, startAfter, type DocumentData, type Firestore, type QueryConstraint, type QueryDocumentSnapshot } from 'firebase/firestore';

export async function buscarPaginaFirestore(db: Firestore, colecao: string, cursor?: QueryDocumentSnapshot<DocumentData>, filtros: QueryConstraint[] = []) {
  const base = collection(db, colecao);
  const consulta = cursor
    ? query(base, ...filtros, orderBy(documentId()), startAfter(cursor), limit(13))
    : query(base, ...filtros, orderBy(documentId()), limit(13));
  const snapshot = await getDocs(consulta);
  return { docs: snapshot.docs.filter((_, i) => i < 12), proxima: snapshot.docs.length > 12 };
}
