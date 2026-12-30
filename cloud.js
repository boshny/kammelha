// تسجيل الدخول بجوجل وحفظ تقدم كل واحد لوحده
const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
const toba = window.toba;
const cfg = window.TOBA_FIREBASE;

async function main() {
  if (!cfg || !cfg.apiKey || cfg.apiKey === 'PASTE') {
    toba.message('لسه محتاج تحط إعدادات Firebase في ملف firebase-config.js');
    return;
  }
  const [{ initializeApp }, auth_, db_] = await Promise.all([
    import(V + 'firebase-app.js'),
    import(V + 'firebase-auth.js'),
    import(V + 'firebase-firestore.js'),
  ]);
  const { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } = auth_;
  const { getFirestore, doc, collection, setDoc, onSnapshot } = db_;

  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);

  toba.canLogin(() => {
    signInWithPopup(auth, new GoogleAuthProvider()).catch(e => {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      toba.message(e.code === 'auth/popup-blocked'
        ? 'المتصفح منع نافذة الدخول. اسمح بيها وجرّب تاني.'
        : 'الدخول ما نجحش. افتح اللينك في كروم وجرّب تاني. (' + e.code + ')');
    });
  });

  // الكتابة من غير نت ما بترجعش رد، فبنستنى شوية وبعدين نقول
  const soon = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('offline')), 8000))]);

  let stops = [];
  onAuthStateChanged(auth, user => {
    stops.forEach(stop => stop());
    stops = [];
    if (!user) { toba.signedOut(); return; }
    toba.signedIn(user.displayName || '', () => signOut(auth).then(() => location.reload()));

    const base = ['users', user.uid];
    const planRef = doc(db, ...base, 'data', 'plan');
    const store = {
      savePlan: p => soon(setDoc(planRef, p)),
      saveBrick: b => soon(setDoc(doc(db, ...base, 'bricks', b.id), b)),
    };
    let plan = null, bricks = [], gotPlan = false, gotBricks = false, started = false;
    const push = () => {
      if (!gotPlan || !gotBricks) return;
      if (started) toba.data(plan, bricks);
      else { started = true; toba.ready(store, plan, bricks); }
    };
    const fail = () => toba.message('مش قادر أوصل لبيتك دلوقتي. اتأكد من النت وافتح تاني.');
    const opts = { includeMetadataChanges: true };
    stops.push(onSnapshot(planRef, opts, s => {
      if (!s.exists() && s.metadata.fromCache) return;
      plan = s.exists() ? s.data() : null; gotPlan = true; push();
    }, fail));
    stops.push(onSnapshot(collection(db, ...base, 'bricks'), opts, s => {
      if (s.empty && s.metadata.fromCache) return;
      bricks = s.docs.map(d => d.data()).sort((a, b) => a.t - b.t); gotBricks = true; push();
    }, fail));
  });
}

main().catch(() => toba.message('مش قادر أحمّل تسجيل الدخول. اتأكد من النت وافتح تاني.'));
