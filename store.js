let connection;
export async function database() {
  if(connection)return connection;
  connection = await new Promise((resolve,reject)=>{
    const r=indexedDB.open('qzn-youcast-player',1);
    r.onupgradeneeded=()=>{r.result.createObjectStore('tracks',{keyPath:'id'});r.result.createObjectStore('meta');};
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });return connection;
}
export async function dbCall(store, method, ...args) {
  const db=await database();return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,method==='getAll'||method==='get'?'readonly':'readwrite');
    const r=tx.objectStore(store)[method](...args);let result;
    r.onsuccess=()=>{result=r.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
