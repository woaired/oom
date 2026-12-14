// IndexedDB 저장소: 앨범, 추억, 지역 대표 사진, 사진·영상(Blob)을 브라우저 안에 저장한다.
const DB = (() => {
  const NAME = 'korea-memory-map';
  const VERSION = 2;
  let dbPromise;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = (e) => {
        const db = req.result;
        if (e.oldVersion < 1) {
          db.createObjectStore('albums', { keyPath: 'id' });
          const mem = db.createObjectStore('memories', { keyPath: 'id' });
          mem.createIndex('albumId', 'albumId');
          db.createObjectStore('media', { keyPath: 'id' });
        }
        if (e.oldVersion < 2) {
          // 지역 대표 사진: id = `${albumId}:${지역코드}`
          const covers = db.createObjectStore('covers', { keyPath: 'id' });
          covers.createIndex('albumId', 'albumId');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(stores, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(stores, mode);
      let result;
      Promise.resolve(fn(t)).then((r) => (result = r), reject);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  const req2p = (req) =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

  const uid = () =>
    (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  const byAlbum = (store) => (albumId) =>
    tx([store], 'readonly', (t) => req2p(t.objectStore(store).index('albumId').getAll(albumId)));

  return {
    uid,
    listAlbums: () => tx(['albums'], 'readonly', (t) => req2p(t.objectStore('albums').getAll())),
    putAlbum: (a) => tx(['albums'], 'readwrite', (t) => req2p(t.objectStore('albums').put(a))),
    listMemories: byAlbum('memories'),
    listAllMemories: () => tx(['memories'], 'readonly', (t) => req2p(t.objectStore('memories').getAll())),
    listAllCovers: () => tx(['covers'], 'readonly', (t) => req2p(t.objectStore('covers').getAll())),
    putMemory: (m) => tx(['memories'], 'readwrite', (t) => req2p(t.objectStore('memories').put(m))),
    getMedia: (id) => tx(['media'], 'readonly', (t) => req2p(t.objectStore('media').get(id))),
    putMedia: (m) => tx(['media'], 'readwrite', (t) => req2p(t.objectStore('media').put(m))),
    deleteMedia: (ids) => tx(['media'], 'readwrite', (t) => ids.forEach((id) => t.objectStore('media').delete(id))),
    listCovers: byAlbum('covers'),
    putCover: (c) => tx(['covers'], 'readwrite', (t) => req2p(t.objectStore('covers').put(c))),
    deleteCover: (id) => tx(['covers'], 'readwrite', (t) => req2p(t.objectStore('covers').delete(id))),
    async deleteMemory(m) {
      await tx(['memories', 'media'], 'readwrite', (t) => {
        t.objectStore('memories').delete(m.id);
        (m.media || []).forEach((x) => t.objectStore('media').delete(x.id));
      });
    },
    async deleteAlbum(albumId) {
      const mems = await this.listMemories(albumId);
      const covers = await this.listCovers(albumId);
      await tx(['albums', 'memories', 'media', 'covers'], 'readwrite', (t) => {
        t.objectStore('albums').delete(albumId);
        mems.forEach((m) => {
          t.objectStore('memories').delete(m.id);
          (m.media || []).forEach((x) => t.objectStore('media').delete(x.id));
        });
        covers.forEach((c) => {
          t.objectStore('covers').delete(c.id);
          if (c.own) t.objectStore('media').delete(c.mediaId);
        });
      });
    },
  };
})();
