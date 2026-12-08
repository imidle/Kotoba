const dates = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function today(now = new Date()) {
  const fields = Object.fromEntries(dates.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export function dayOffset(day, offset) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function emptyProfile() {
  return {
    settings: { name: '', goal: 30, theme: 'light', palette: 'lavender', level: 'pre' },
    xp: 0, days: {}, progress: {}, attempts: {}, mistakes: {}, cards: {}, bookmarks: [],
  };
}

const storageError = () => new Error('Penyimpanan browser tidak tersedia. Izinkan penyimpanan situs untuk membuka dan menyimpan progres Kotoba.');
let database;

function connect() {
  if (!database) database = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(storageError());
      return;
    }
    const scope = new URL('./', import.meta.url).pathname;
    const request = indexedDB.open(`kotoba-pages:${scope}`, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('state');
    request.onerror = () => reject(storageError());
    request.onsuccess = () => {
      const connection = request.result;
      connection.onversionchange = () => {
        connection.close();
        database = undefined;
      };
      resolve(connection);
    };
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function profileTransaction(callback, write) {
  const db = await connect();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('state', write ? 'readwrite' : 'readonly');
    const records = transaction.objectStore('state');
    const load = records.get('profile');
    let output;
    let editError;
    transaction.oncomplete = () => resolve(output);
    transaction.onabort = () => reject(editError ?? storageError());
    load.onsuccess = () => {
      const profile = load.result ?? emptyProfile();
      try {
        output = callback(profile);
        if (write) records.put(profile, 'profile');
      } catch (error) {
        editError = error;
        transaction.abort();
      }
    };
  });
}

export const readProfile = () => profileTransaction(profile => profile, false);
export const updateProfile = editor => profileTransaction(editor, true);
