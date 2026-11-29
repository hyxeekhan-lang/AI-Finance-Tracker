import { useState, useRef, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Send, Globe, ChevronDown, Sparkles, Volume2, VolumeX, Loader2 } from 'lucide-react'

// ── Multilingual guide content ──────────────────────────────────────────────
const LANGUAGES = [
  { code: 'en', label: 'English', flag: '🇬🇧', speechCode: 'en-US' },
  { code: 'ur', label: 'اردو', flag: '🇵🇰', speechCode: 'ur-PK' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦', speechCode: 'ar-SA' },
  { code: 'fr', label: 'Français', flag: '🇫🇷', speechCode: 'fr-FR' },
  { code: 'es', label: 'Español', flag: '🇪🇸', speechCode: 'es-ES' },
  { code: 'tr', label: 'Türkçe', flag: '🇹🇷', speechCode: 'tr-TR' },
  { code: 'id', label: 'Bahasa', flag: '🇮🇩', speechCode: 'id-ID' },
  { code: 'zh', label: '中文', flag: '🇨🇳', speechCode: 'zh-CN' },
]

type LangCode = typeof LANGUAGES[number]['code']

interface GuideTopic {
  id: string
  icon: string
  title: Record<LangCode, string>
  messages: Record<LangCode, string[]>
}

const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'getting-started',
    icon: '🚀',
    title: {
      en: 'Getting Started', ur: 'شروع کریں', ar: 'البدء', fr: 'Commencer',
      es: 'Primeros Pasos', tr: 'Başlangıç', id: 'Memulai', zh: '入门',
    },
    messages: {
      en: [
        'Welcome to AI Finance Tracker! 👋',
        'Here\'s how to get started in 3 easy steps:',
        '1️⃣ Sign up for free — no credit card needed',
        '2️⃣ Add your first income or expense from the dashboard',
        '3️⃣ Let AI analyze your spending and give you insights',
        'Your data is secure and encrypted. Start tracking your finances today!',
      ],
      ur: [
        'AI Finance Tracker میں خوش آمدید! 👋',
        'یہ رہا 3 آسان قدموں میں شروعات:',
        '1️⃣ مفت سائن اپ کریں — کریڈٹ کارڈ کی ضرورت نہیں',
        '2️⃣ ڈیش بورڈ سے اپنی پہلی آمد یا خرچ شامل کریں',
        '3️⃣ AI کو اپنے اخراجات کا تجزیہ کرنے دیں اور بینڈش حاصل کریں',
        'آپ کا ڈیٹا محفوظ اور خفیہ ہے۔ آج ہی اپنے مالیات کا دریافت شروع کریں!',
      ],
      ar: [
        'مرحبًا بك في AI Finance Tracker! 👋',
        'إليك كيفية البدء في 3 خطوات سهلة:',
        '1️⃣ سجل مجانًا — لا حاجة لبطاقة ائتمان',
        '2️⃣ أضف أول دخل أو مصروف من لوحة التحكم',
        '3️⃣ دع الذكاء الاصطناعي يحلل إنفاقك ويعطيك رؤى',
        'بياناتك آمنة ومشفرة. ابدأ تتبع financesك اليوم!',
      ],
      fr: [
        'Bienvenue sur AI Finance Tracker! 👋',
        'Voici comment commencer en 3 étapes simples:',
        '1️⃣ Inscrivez-vous gratuitement — aucune carte bancaire requise',
        '2️⃣ Ajoutez votre premier revenu ou dépense depuis le tableau de bord',
        '3️⃣ Laissez l\'IA analyser vos dépenses et vous donner des conseils',
        'Vos données sont sécurisées et cryptées. Commencez à suivre vos finances dès aujourd\'hui!',
      ],
      es: [
        '¡Bienvenido a AI Finance Tracker! 👋',
        'Así es como empezar en 3 pasos fáciles:',
        '1️⃣ Regístrate gratis — no se necesita tarjeta de crédito',
        '2️⃣ Agrega tu primer ingreso o gasto desde el panel',
        '3️⃣ Deja que la IA analice tus gastos y te dé consejos',
        'Tus datos están seguros y encriptados. ¡Empieza a rastrear tus finanzas hoy!',
      ],
      tr: [
        'AI Finance Tracker\'a hoş geldiniz! 👋',
        '3 kolay adımda nasıl başlayacağınız:',
        '1️⃣ Ücretsiz kayıt olun — kredi kartı gerekmez',
        '2️⃣ Kontrol panelinden ilk gelirinizi veya giderinizi ekleyin',
        '3️⃣ Yapay zekanın harcamalarınızı analiz etmesine ve öneriler vermesine izin verin',
        'Verileriniz güvenli ve şifreli. Finanslarınızı bugün takip etmeye başlayın!',
      ],
      id: [
        'Selamat datang di AI Finance Tracker! 👋',
        'Berikut cara memulai dalam 3 langkah mudah:',
        '1️⃣ Daftar gratis — tidak perlu kartu kredit',
        '2️⃣ Tambah pengeluaran atau pemasukan pertama dari dashboard',
        '3️⃣ Biarkan AI menganalisis pengeluaranmu dan memberi insight',
        'Datamu aman dan terenkripsi. Mulai lacak keuanganmu hari ini!',
      ],
      zh: [
        '欢迎使用 AI Finance Tracker！👋',
        '以下是 3 个简单步骤开始使用：',
        '1️⃣ 免费注册 — 无需信用卡',
        '2️⃣ 从仪表板添加您的第一笔收入或支出',
        '3️⃣ 让 AI 分析您的消费并提供洞察',
        '您的数据安全且加密。立即开始追踪您的财务！',
      ],
    },
  },
  {
    id: 'add-transaction',
    icon: '💰',
    title: {
      en: 'Add Transaction', ur: 'ٹرانزیکشن شامل کریں', ar: 'إضافة معاملة',
      fr: 'Ajouter Transaction', es: 'Agregar Transacción', tr: 'İşlem Ekle',
      id: 'Tambah Transaksi', zh: '添加交易',
    },
    messages: {
      en: [
        'Adding transactions is easy! 💸',
        'From your Dashboard, click "Quick Add" or go to Income/Expenses.',
        'You can also use natural language! Try typing:',
        '• "Spent PKR 500 on biryani"',
        '• "Received Rs. 5000 salary"',
        '• "Paid Rs. 1500 rent"',
        'AI auto-detects the amount, category, and type!',
      ],
      ur: [
        'ٹرانزیکشن شامل کرنا آسان ہے! 💸',
        'اپنے ڈیش بورڈ سے "Quick Add" پر کلک کریں یا Income/Expenses میں جائیں۔',
        'آپ قدرتی زبان بھی استعمال کر سکتے ہیں! یہ ٹائپ کریں:',
        '• "Spent PKR 500 on biryani"',
        '• "Received Rs. 5000 salary"',
        '• "Paid Rs. 1500 rent"',
        'AI خودکار طور پر رقم، زمرہ اور قسم کی شناخت کرتا ہے!',
      ],
      ar: [
        'إضافة المعاملات سهلة! 💸',
        'من لوحة التحكم، انقر على "إضافة سريعة" أو اذهب إلى الدخل/المصروفات.',
        'يمكنك أيضًا استخدام اللغة الطبيعية! جرّب الكتابة:',
        '• "أنفقت 500 روبية على البريانى"',
        '• "تلقّيت 5000 روبية راتب"',
        '• "دفعت 1500 روبية إيجار"',
        'يكتشف الذكاء الاصطناعي المبلغ والفئة والنوع تلقائيًا!',
      ],
      fr: [
        'Ajouter des transactions est facile! 💸',
        'Depuis votre tableau de bord, cliquez sur "Ajout Rapide" ou allez dans Revenus/Dépenses.',
        'Vous pouvez aussi utiliser le langage naturel! Essayez:',
        '• "J\'ai dépensé 500 PKR pour le biryani"',
        '• "Reçu 5000 Rs de salaire"',
        '• "Payé 1500 Rs de loyer"',
        'L\'IA détecte automatiquement le montant, la catégorie et le type!',
      ],
      es: [
        '¡Agregar transacciones es fácil! 💸',
        'Desde tu Panel, haz clic en "Agregar Rápido" o ve a Ingresos/Gastos.',
        '¡También puedes usar lenguaje natural! Prueba escribir:',
        '• "Gasté 500 PKR en biryani"',
        '• "Recibí 5000 Rs de salario"',
        '• "Pagué 1500 Rs de renta"',
        '¡La IA detecta automáticamente el monto, categoría y tipo!',
      ],
      tr: [
        'İşlem eklemek kolaydır! 💸',
        'Kontrol Panelinizden "Hızlı Ekle"yi tıklayın veya Gelir/Giderlere gidin.',
        'Doğal dil de kullanabilirsiniz! Şunu yazmayı deneyin:',
        '• "500 PKR bifción harcadım"',
        '• "5000 Rs maaş aldım"',
        '• "1500 Rs kira ödedim"',
        'Yapay zeka otomatik olarak tutarı, kategoriyi ve türü algılar!',
      ],
      id: [
        'Menambah transaksi mudah! 💸',
        'Dari Dashboard, klik "Quick Add" atau masuk ke Pemasukan/Pengeluaran.',
        'Kamu juga bisa pakai bahasa alami! Coba ketik:',
        '• "Spent PKR 500 on biryani"',
        '• "Received Rs. 5000 salary"',
        '• "Paid Rs. 1500 rent"',
        'AI otomatis mendeteksi jumlah, kategori, dan tipe!',
      ],
      zh: [
        '添加交易很简单！💸',
        '从仪表板点击"快速添加"或进入收入/支出页面。',
        '您还可以使用自然语言！尝试输入：',
        '• "Spent PKR 500 on biryani"（花500卢比吃了一顿饭）',
        '• "Received Rs. 5000 salary"（收到5000工资）',
        '• "Paid Rs. 1500 rent"（付了1500房租）',
        'AI 自动识别金额、类别和类型！',
      ],
    },
  },
  {
    id: 'ai-insights',
    icon: '🤖',
    title: {
      en: 'AI Insights', ur: 'AI بینڈش', ar: 'رؤى الذكاء الاصطناعي',
      fr: 'Aperçus IA', es: 'Insights de IA', tr: 'Yapay Zeka Öngörileri',
      id: 'Insight AI', zh: 'AI 洞察',
    },
    messages: {
      en: [
        'Our AI analyzes your financial data to give you smart insights! 🧠',
        'Go to Dashboard → AI Insights to see:',
        '• Spending patterns & trends',
        '• Budget recommendations',
        '• Money leak detection',
        '• Savings opportunities',
        '• Monthly financial health score',
        'The more data you add, the smarter the insights become!',
      ],
      ur: [
        'ہمارا AI آپ کے مالی ڈیٹا کا تجزیہ کر کے ذہین بینڈش فراہم کرتا ہے! 🧠',
        'ڈیش بورڈ → AI Insights میں جائیں تاکہ دیکھیں:',
        '• خرچ کے رجحانات اور رجحانات',
        '• بجٹ کی سفارشات',
        '• پیسے کے رشتے کی نشاندہی',
        '• بچت کے مواقع',
        '• ماہانہ مالی صحت اسکور',
        'آپ جتنا زیادہ ڈیٹا شامل کریں گے، بینڈش اتنا ذہین ہو جائے گا!',
      ],
      ar: [
        'يحلل الذكاء الاصطناعي بياناتك المالية ليعطيك رؤى ذكية! 🧠',
        'اذهب إلى لوحة التحكم → رؤى الذكاء الاصطناعي لترى:',
        '• أنماط الإنفاق والاتجاهات',
        '• توصيات الميزانية',
        '• كشف تسرب الأموال',
        '• فرص التوفير',
        '• درجة الصحة المالية الشهرية',
        'كلما أضفت بيانات أكثر، أصبحت الرؤى أذكى!',
      ],
      fr: [
        'Notre IA analyse vos données financières pour vous donner des insights intelligents! 🧠',
        'Allez dans Tableau de bord → Insights IA pour voir:',
        '• Les tendances de dépenses',
        '• Recommandations budgétaires',
        '• Détection de fuites d\'argent',
        '• Opportunités d\'épargne',
        '• Score de santé financière mensuel',
        'Plus vous ajoutez de données, plus les insights deviennent intelligents!',
      ],
      es: [
        '¡Nuestra IA analiza tus datos financieros para darte insights inteligentes! 🧠',
        'Ve al Panel → Insights de IA para ver:',
        '• Patrones y tendencias de gasto',
        '• Recomendaciones de presupuesto',
        '• Detección de fugas de dinero',
        '• Oportunidades de ahorro',
        '• Puntuación de salud financiera mensual',
        '¡Más datos agregues, más inteligentes serán los insights!',
      ],
      tr: [
        'Yapay zekamız finansal verilerinizi analiz ederek akıllı öneriler sunar! 🧠',
        'Kontrol Paneli → AI Önerileri\'ne gidin:',
        '• Harcama kalıpları ve trendleri',
        '• Bütçe önerileri',
        '• Para sızıntısı tespiti',
        '• Tasarruf fırsatları',
        '• Aylık finansal sağlık puanı',
        'Ne kadar çok veri eklerseniz, öneriler o kadar akıllı olur!',
      ],
      id: [
        'AI kami menganalisis data keuanganmu untuk memberikan insight cerdas! 🧠',
        'Pergi ke Dashboard → AI Insights untuk melihat:',
        '• Pola dan tren pengeluaran',
        '• Rekomendasi budget',
        '• Deteksi kebocoran uang',
        '• Peluang menabung',
        '• Skor kesehatan keuangan bulanan',
        'Semakin banyak data yang kamu tambah, semakin cerdas insight-nya!',
      ],
      zh: [
        '我们的 AI 分析您的财务数据，为您提供智能洞察！🧠',
        '前往仪表板 → AI 洞察 查看：',
        '• 消费模式和趋势',
        '• 预算建议',
        '• 资金泄漏检测',
        '• 储蓄机会',
        '• 月度财务健康评分',
        '您添加的数据越多，洞察就越智能！',
      ],
    },
  },
  {
    id: 'budget',
    icon: '📊',
    title: {
      en: 'Budget Tracking', ur: 'بجٹ ٹریکنگ', ar: 'تتبع الميزانية',
      fr: 'Suivi Budget', es: 'Seguimiento Presupuesto', tr: 'Bütçe Takibi',
      id: 'Pelacakan Budget', zh: '预算追踪',
    },
    messages: {
      en: [
        'Set budgets to control your spending! 📊',
        'Go to Dashboard → Budget to:',
        '• Set monthly limits for each category',
        '• Get alerts when you\'re close to your limit',
        '• See visual progress bars for each budget',
        '• Track food, transport, bills, and more',
        'Pro tip: Set realistic budgets first, then optimize over time!',
      ],
      ur: [
        'اپنے خرچ کو کنٹرول کرنے کے لیے بجٹ مقرر کریں! 📊',
        'ڈیش بورڈ → بجٹ میں جائیں تاکہ:',
        '• ہر زمرے کے لیے ماہانہ حد مقرر کریں',
        '• حد کے قریب ہونے پر alerts حاصل کریں',
        '• ہر بجٹ کے لیے بصری پروگریس بار دیکھیں',
        '• کھانا، نقل و حرکت، بلز وغیرہ کو ٹریک کریں',
        'ٹپ: پہلے حقیقی بجٹ مقرر کریں، پھر بہتر بنائیں!',
      ],
      ar: [
        'حدد ميزانيات للتحكم في إنفاقك! 📊',
        'اذهب إلى لوحة التحكم → الميزانية لـ:',
        '• تعيين حدود شهرية لكل فئة',
        '• تنبيهات عندما تقترب من الحد',
        '• أشرطة تقدم بصرية لكل ميزانية',
        '• تتبع الطعام والنقل والحسابات والمزيد',
        'نصيحة: حدد ميزانيات واقعية أولاً، ثمحسّن بمرور الوقت!',
      ],
      fr: [
        'Définissez des budgets pour contrôler vos dépenses! 📊',
        'Allez dans Tableau de bord → Budget pour:',
        '• Définir des limites mensuelles par catégorie',
        '• Recevoir des alertes quand vous approchez de la limite',
        '• Voir des barres de progression visuelles',
        '• Suivre la nourriture, transport, factures et plus',
        'Astuce: Définissez des budgets réalistes d\'abord, puis optimisez!',
      ],
      es: [
        '¡Establece presupuestos para controlar tus gastos! 📊',
        'Ve al Panel → Presupuesto para:',
        '• Establecer límites mensuales por categoría',
        '• Recibir alertas cuando estés cerca del límite',
        '• Ver barras de progreso visuales',
        '• Rastrear comida, transporte, facturas y más',
        'Consejo: Establece presupuestos realistas primero, ¡luego optimiza!',
      ],
      tr: [
        'Harcamalarınızı kontrol etmek için bütçe belirleyin! 📊',
        'Kontrol Paneli → Bütçe\'ye gidin:',
        '• Her kategori için aylık limitler belirleyin',
        '• Limitinize yaklaştığınızda uyarılar alın',
        '• Her bütçe için görsel ilerleme çubukları görün',
        '• Yemek, ulaşım, faturalar ve daha fazlasını takip edin',
        'İpucu: Önce gerçekçi bütçeler belirleyin, sonra optimize edin!',
      ],
      id: [
        'Atur budget untuk mengontrol pengeluaranmu! 📊',
        'Pergi ke Dashboard → Budget untuk:',
        '• Atur batas bulanan per kategori',
        '• Dapat alert saat mendekati batas',
        '• Lihat progress bar visual',
        '• Lacak makanan, transportasi, tagihan, dll',
        'Tips: Atur budget realistis dulu, lalu optimasi seiring waktu!',
      ],
      zh: [
        '设置预算来控制您的支出！📊',
        '前往仪表板 → 预算 来：',
        '• 为每个类别设置月度限额',
        '• 接近限额时获得提醒',
        '• 查看每个预算的可视化进度条',
        '• 追踪餐饮、交通、账单等',
        '提示：先设置合理的预算，然后逐步优化！',
      ],
    },
  },
  {
    id: 'troubleshoot',
    icon: '🔧',
    title: {
      en: 'Troubleshooting', ur: 'مسائل حل کریں', ar: 'استكشاف الأخطاء',
      fr: 'Dépannage', es: 'Solución de Problemas', tr: 'Sorun Giderme',
      id: 'Pemecahan Masalah', zh: '故障排除',
    },
    messages: {
      en: [
        'Having issues? Let\'s fix them! 🔧',
        'Common problems and solutions:',
        '',
        '❌ "Transaction not saving" → Make sure you\'re logged in. Try refreshing the page.',
        '❌ "Dashboard not loading" → Clear your browser cache and try again.',
        '❌ "Can\'t add transaction" → Check your internet connection and try again.',
        '❌ "Login failed" → Make sure email & password are correct. Use "Forgot Password" if needed.',
        '',
        'Still having issues? Contact us at support@aifinancepk.site or click the WhatsApp button! 💬',
      ],
      ur: [
        'مسائل ہیں؟ آئیے انہیں حل کرتے ہیں! 🔧',
        'عام مسائل اور حل:',
        '',
        '❌ "ٹرانزیکشن محفوظ نہیں ہو رہی" → یقینی کریں کہ آپ لاگ ان ہیں۔ صفحہ ریفریش کریں۔',
        '❌ "ڈیش بورڈ لوڈ نہیں ہو رہا" → اپنے براؤزر کی کیشے صاف کریں۔',
        '❌ "ٹرانزیکشن شامل نہیں ہو رہی" → اپنا انٹرنیٹ کنکشن چیک کریں۔',
        '❌ "لاگ ان ناکام" → ای میل اور پاسورڈ چیک کریں۔ "پاسورڈ بھول گئے" استعمال کریں۔',
        '',
        'ابھی بھی مسائل ہیں؟ WhatsApp بٹن پر کلک کریں! 💬',
      ],
      ar: [
        'هل تواجه مشاكل؟ دعنا ن-fixها! 🔧',
        'المشاريع الشائعة والحلول:',
        '',
        '❌ "المعاملة لا تُحفظ" → تأكد من تسجيل الدخول. جرّب تحديث الصفحة.',
        '❌ "لوحة التحكم لا تُحمّل" → امسح ذاكرة التخزين المؤقت للمتصفح.',
        '❌ "لا يمكن إضافة معاملة" → تحقق من اتصال الإنترنت.',
        '❌ "فشل تسجيل الدخول" → تحقق من البريد الإلكتروني وكلمة المرور.',
        '',
        'لا تزال تواجه مشاكل؟ تواصل معنا عبر WhatsApp! 💬',
      ],
      fr: [
        'Des problèmes? Résolvons-les! 🔧',
        'Problèmes courants et solutions:',
        '',
        '❌ "Transaction non enregistrée" → Assurez-vous d\'être connecté. Rafraîchissez la page.',
        '❌ "Tableau de bord ne se charge pas" → Videz le cache de votre navigateur.',
        '❌ "Impossible d\'ajouter une transaction" → Vérifiez votre connexion internet.',
        '❌ "Échec de connexion" → Vérifiez email et mot de passe.',
        '',
        'Encore des problèmes? Contactez-nous via WhatsApp! 💬',
      ],
      es: [
        '¿Tienes problemas? ¡Arreglémoslos! 🔧',
        'Problemas comunes y soluciones:',
        '',
        '❌ "Transacción no se guarda" → Asegúrate de estar conectado. Actualiza la página.',
        '❌ "Panel no carga" → Limpia la caché del navegador.',
        '❌ "No se puede agregar transacción" → Verifica tu conexión a internet.',
        '❌ "Error de inicio de sesión" → Verifica email y contraseña.',
        '',
        '¿Sigues con problemas? ¡Contáctanos por WhatsApp! 💬',
      ],
      tr: [
        'Sorunlar mı var? Çözelim! 🔧',
        'Yaygın sorunlar ve çözümler:',
        '',
        '❌ "İşlem kaydedilmiyor" → Giriş yaptığınızdan emin olun. Sayfayı yenileyin.',
        '❌ "Kontrol paneli yüklenmiyor" → Tarayıcı önbelleğini temizleyin.',
        '❌ "İşlem eklenemiyor" → İnternet bağlantınızı kontrol edin.',
        '❌ "Giriş başarısız" → E-posta ve şifrenizi kontrol edin.',
        '',
        'Hâlâ sorunlar var? Bize WhatsApp\'tan ulaşın! 💬',
      ],
      id: [
        'Ada masalah? Mari kita perbaiki! 🔧',
        'Masalah umum dan solusi:',
        '',
        '❌ "Transaksi tidak tersimpan" → Pastikan sudah login. Coba refresh halaman.',
        '❌ "Dashboard tidak load" → Bersihkan cache browser.',
        '❌ "Tidak bisa tambah transaksi" → Cek koneksi internet.',
        '❌ "Login gagal" → Cek email dan password.',
        '',
        'Masih ada masalah? Hubungi kami via WhatsApp! 💬',
      ],
      zh: [
        '遇到问题？让我们解决！🔧',
        '常见问题和解决方案：',
        '',
        '❌ "交易未保存" → 确保已登录。尝试刷新页面。',
        '❌ "仪表板无法加载" → 清除浏览器缓存。',
        '❌ "无法添加交易" → 检查网络连接。',
        '❌ "登录失败" → 检查邮箱和密码是否正确。',
        '',
        '仍有问题？通过 WhatsApp 联系我们！💬',
      ],
    },
  },
  {
    id: 'tools',
    icon: '🧰',
    title: {
      en: 'Free Tools', ur: 'مفت ٹولز', ar: 'أدوات مجانية',
      fr: 'Outils Gratuits', es: 'Herramientas Gratis', tr: 'Ücretsiz Araçlar',
      id: 'Alat Gratis', zh: '免费工具',
    },
    messages: {
      en: [
        'We offer free financial tools! 🧰',
        '• 📿 Zakat Calculator — Calculate your annual Zakat',
        '• 💱 Currency Converter — Live exchange rates',
        '• 👥 Committee Tracker — Manage BC/committee',
        '• 🏦 Loan Calculator — Calculate loan payments',
        '• 📸 Scan Receipt — Upload receipt to auto-add expense',
        '',
        'All tools are free and available from your dashboard!',
      ],
      ur: [
        'ہم مفت مالی ٹولز فراہم کرتے ہیں! 🧰',
        '• 📿 زکوٰة کیلکولیٹر — اپنا سالانہ زکوٰة حساب کریں',
        '• 💱 کرنسی کنورٹر — لائیو ایکسچینج ریٹس',
        '• 👥 کمیٹی ٹریکر — BC/کمیٹی کا انتظام کریں',
        '• 🏦 قرضہ کیلکولیٹر — قرضہ کی اقساط حساب کریں',
        '• 📸 رسید اسکین — رسید اپلوڈ کر کے خودکار خرچ شامل کریں',
        '',
        'تمام ٹولز مفت ہیں اور آپ کے ڈیش بورڈ سے دستیاب ہیں!',
      ],
      ar: [
        'نقدم أدوات مالية مجانية! 🧰',
        '• 📿 حاسبة الزكاة — احسب زكاتك السنوية',
        '• 💱 محول العملات — أسعار صرف مباشرة',
        '• 👥 متتبع اللجان — إدارة الهيئات',
        '• 🏦 حاسبة القروض — احسب أقساط القروض',
        '• 📸 مسح الإيصالات — ارفع الإيصال لإضافة المصروف تلقائيًا',
        '',
        'جميع الأدوات مجانية ومتوفرة من لوحة التحكم!',
      ],
      fr: [
        'Nous offrons des outils financiers gratuits! 🧰',
        '• 📿 Calculateur Zakat — Calculez votre Zakat annuelle',
        '• 💱 Convertisseur de Devises — Taux de change en direct',
        '• 👥 Suivi de Comité — Gérez votre comité',
        '• 🏦 Calculateur de Prêt — Calculez les paiements',
        '• 📸 Scanner Reçu — Uploadez un reçu pour ajouter une dépense',
        '',
        'Tous les outils sont gratuits et disponibles depuis votre tableau de bord!',
      ],
      es: [
        '¡Ofrecemos herramientas financieras gratis! 🧰',
        '• 📿 Calculadora Zakat — Calcula tu Zakat anual',
        '• 💱 Convertidor de Moneda — Tipos de cambio en vivo',
        '• 👥 Seguimiento de Comité — Gestiona tu comité',
        '• 🏦 Calculadora de Préstamo — Calcula pagos de préstamo',
        '• 📸 Escanear Recibo — Sube un recibo para agregar gasto automático',
        '',
        '¡Todas las herramientas son gratis y están disponibles desde tu panel!',
      ],
      tr: [
        'Ücretsiz finansal araçlar sunuyoruz! 🧰',
        '• 📿 Zekat Hesaplayıcı — Yıllık zekatınızı hesaplayın',
        '• 💱 Döviz Çevirici — Canlı döviz kurları',
        '• 👥 Komite Takipçisi — Komitenizi yönetin',
        '• 🏦 Kredi Hesaplayıcı — Kredi ödemelerini hesaplayın',
        '• 📸 Makbuz Tarama — Makbuz yükleyerek otomatik gider ekleyin',
        '',
        'Tüm araçlar ücretsiz ve kontrol panelinizden erişilebilir!',
      ],
      id: [
        'Kami menyediakan tools keuangan gratis! 🧰',
        '• 📿 Kalkulator Zakat — Hitung zakat tahunan',
        '• 💱 Konverter Mata Uang — Kurs live',
        '• 👥 Tracker Komite — Kelola komite/BC',
        '• 🏦 Kalkulator Pinjaman — Hitung cicilan',
        '• 📸 Scan Struk — Upload struk untuk auto tambah pengeluaran',
        '',
        'Semua tools gratis dan tersedia dari dashboard!',
      ],
      zh: [
        '我们提供免费的金融工具！🧰',
        '• 📿 天课计算器 — 计算您的年度天课',
        '• 💱 货币转换器 — 实时汇率',
        '• 👥 委员会追踪器 — 管理委员会',
        '• 🏦 贷款计算器 — 计算贷款还款',
        '• 📸 扫描收据 — 上传收据自动添加支出',
        '',
        '所有工具免费，可从仪表板访问！',
      ],
    },
  },
]

// ── Quick reply suggestions per language ────────────────────────────────────
const QUICK_REPLIES: Record<LangCode, string[]> = {
  en: ['Getting Started', 'Add Transaction', 'AI Insights', 'Budget', 'Troubleshooting', 'Free Tools'],
  ur: ['شروع کریں', 'ٹرانزیکشن', 'AI بینڈش', 'بجٹ', 'مسائل حل', 'مفت ٹولز'],
  ar: ['البدء', 'إضافة معاملة', 'رؤى AI', 'الميزانية', 'استكشاف الأخطاء', 'أدوات مجانية'],
  fr: ['Commencer', 'Ajouter Transaction', 'Aperçus IA', 'Budget', 'Dépannage', 'Outils Gratuits'],
  es: ['Primeros Pasos', 'Agregar Transacción', 'Insights IA', 'Presupuesto', 'Solucionar', 'Herramientas'],
  tr: ['Başlangıç', 'İşlem Ekle', 'AI Önerileri', 'Bütçe', 'Sorun Giderme', 'Araçlar'],
  id: ['Memulai', 'Tambah Transaksi', 'AI Insights', 'Budget', 'Masalah', 'Alat Gratis'],
  zh: ['入门', '添加交易', 'AI 洞察', '预算', '故障排除', '免费工具'],
}

// Map quick reply text → topic id
function findTopic(text: string): GuideTopic | undefined {
  const lower = text.toLowerCase()
  return GUIDE_TOPICS.find(t => {
    const titles = Object.values(t.title).map(v => v.toLowerCase())
    return titles.some(title => lower.includes(title.toLowerCase()) || title.toLowerCase().includes(lower))
  })
}

interface ChatMessage {
  id: string
  role: 'bot' | 'user'
  text: string
  isTyping?: boolean
}

function generateId() {
  return Math.random().toString(36).substring(2, 10)
}

// ── Voice / TTS helpers ─────────────────────────────────────────────────────
function getSpeechLang(code: LangCode): string {
  return LANGUAGES.find(l => l.code === code)?.speechCode || 'en-US'
}

function speakText(text: string, langCode: LangCode) {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  // Strip emoji and special chars for cleaner TTS
  const clean = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}‍️]/gu, '').trim()
  if (!clean) return
  const utterance = new SpeechSynthesisUtterance(clean)
  utterance.lang = getSpeechLang(langCode)
  utterance.rate = 0.95
  utterance.pitch = 1
  // Try to find a matching voice
  const voices = window.speechSynthesis.getVoices()
  const match = voices.find(v => v.lang.startsWith(langCode))
  if (match) utterance.voice = match
  window.speechSynthesis.speak(utterance)
}

function stopSpeaking() {
  window.speechSynthesis?.cancel()
}

export default function GuideRobot() {
  const { pathname } = useLocation()
  // Hide on dashboard — AI chatbot and sidebar already provide guidance there
  if (pathname.startsWith('/dashboard')) return null

  const [isOpen, setIsOpen] = useState(false)
  const [lang, setLang] = useState<LangCode>('en')
  const [showLangPicker, setShowLangPicker] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [voiceOn, setVoiceOn] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => { scrollToBottom() }, [messages, scrollToBottom])

  // Preload voices (needed on some browsers)
  useEffect(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices()
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices()
    }
  }, [])

  // Speak bot messages when voice is on
  useEffect(() => {
    if (voiceOn && messages.length > 0) {
      const last = messages[messages.length - 1]
      if (last.role === 'bot' && !last.isTyping) {
        speakText(last.text, lang)
      }
    }
  }, [messages, voiceOn, lang])

  // Stop speaking when chat closes
  useEffect(() => {
    if (!isOpen) stopSpeaking()
  }, [isOpen])

  // Welcome message on first open
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const welcome: Record<LangCode, string> = {
        en: 'Hi! I\'m your AI Finance Guide 🤖\nI can help you understand how this website works. Pick a topic below or ask me anything!',
        ur: 'ہیلو! میں آپ کا AI Finance گائیڈ ہوں 🤖\nمیں آپ کو سمجھنے میں مدد کر سکتا ہوں کہ یہ ویب سائٹ کیسے کام کرتی ہے۔ نیچے سے کوئی بھی موضوع منتخب کریں!',
        ar: 'مرحبًا! أنا دليل AI Finance الخاص بك 🤖\nيمكنني مساعدتك في فهم كيفية عمل هذا الموقع. اختر موضوعًا أدناه!',
        fr: 'Bonjour! Je suis votre guide AI Finance 🤖\nJe peux vous aider à comprendre comment ce site fonctionne. Choisissez un sujet ci-dessous!',
        es: '¡Hola! Soy tu guía de AI Finance 🤖\nPuedo ayudarte a entender cómo funciona este sitio. ¡Elige un tema abajo!',
        tr: 'Merhaba! Ben AI Finance Rehberinizim 🤖\nBu sitenin nasıl çalıştığını anlamanıza yardımcı olabilirim. Aşağıdan bir konu seçin!',
        id: 'Halo! Saya AI Finance Guide-mu 🤖\nSaya bisa bantu kamu memahami cara kerja website ini. Pilih topik di bawah!',
        zh: '你好！我是您的 AI Finance 指南 🤖\n我可以帮您了解这个网站的工作原理。请在下方选择一个主题！',
      }
      setMessages([{
        id: generateId(),
        role: 'bot',
        text: welcome[lang],
      }])
    }
  }, [isOpen, lang])

  // Reset messages when language changes (if already open)
  const changeLang = (newLang: LangCode) => {
    setLang(newLang)
    setShowLangPicker(false)
    setMessages([])
    stopSpeaking()
  }

  const toggleVoice = () => {
    setVoiceOn(prev => {
      if (prev) stopSpeaking()
      return !prev
    })
  }

  const handleSend = (text?: string) => {
    const msg = (text || input).trim()
    if (!msg) return
    setInput('')
    stopSpeaking()

    // Add user message
    setMessages(prev => [...prev, { id: generateId(), role: 'user', text: msg }])

    // Show typing indicator
    setIsTyping(true)
    const typingId = generateId()
    setMessages(prev => [...prev, { id: typingId, role: 'bot', text: '', isTyping: true }])

    // Find matching topic
    const topic = findTopic(msg)
    const delay = topic ? 600 : 800

    setTimeout(() => {
      // Remove typing indicator
      setMessages(prev => prev.filter(m => m.id !== typingId))
      setIsTyping(false)

      if (topic) {
        const topicMessages = topic.messages[lang] || topic.messages.en
        // Add messages one by one with typing delay
        topicMessages.forEach((m, i) => {
          setTimeout(() => {
            setMessages(prev => [...prev, { id: generateId(), role: 'bot', text: m }])
          }, 350 * (i + 1))
        })
      } else {
        // Fallback — show available topics
        const fallback: Record<LangCode, string> = {
          en: 'I can help with these topics:\n\n🚀 Getting Started\n💰 Add Transaction\n🤖 AI Insights\n📊 Budget Tracking\n🔧 Troubleshooting\n🧰 Free Tools\n\nTap any button below!',
          ur: 'میں ان موضوعات میں مدد کر سکتا ہوں:\n\n🚀 شروع کریں\n💰 ٹرانزیکشن شامل کریں\n🤖 AI بینڈش\n📊 بجٹ ٹریکنگ\n🧰 مفت ٹولز\n\nنیچے کسی بھی بٹن پر کلک کریں!',
          ar: 'يمكنني المساعدة في هذه المواضيع:\n\n🚀 البدء\n💰 إضافة معاملة\n🤖 رؤى AI\n📊 تتبع الميزانية\n🧰 أدوات مجانية',
          fr: 'Je peux aider avec ces sujets:\n\n🚀 Commencer\n💰 Ajouter Transaction\n🤖 Aperçus IA\n📊 Budget\n🧰 Outils Gratuits',
          es: 'Puedo ayudarte con estos temas:\n\n🚀 Primeros Pasos\n💰 Agregar Transacción\n🤖 Insights IA\n📊 Presupuesto\n🧰 Herramientas',
          tr: 'Bu konularda yardımcı olabilirim:\n\n🚀 Başlangıç\n💰 İşlem Ekle\n🤖 AI Önerileri\n📊 Bütçe\n🧰 Araçlar',
          id: 'Saya bisa bantu dengan topik ini:\n\n🚀 Memulai\n💰 Tambah Transaksi\n🤖 AI Insights\n📊 Budget\n🧰 Alat Gratis',
          zh: '我可以帮您了解以下主题：\n\n🚀 入门\n💰 添加交易\n🤖 AI 洞察\n📊 预算\n🧰 免费工具',
        }
        setMessages(prev => [...prev, { id: generateId(), role: 'bot', text: fallback[lang] || fallback.en }])
      }
    }, delay)
  }

  const speakMessage = (text: string) => {
    if (voiceOn) {
      speakText(text, lang)
    }
  }

  const currentLang = LANGUAGES.find(l => l.code === lang) || LANGUAGES[0]

  return (
    <>
      {/* Holographic ring keyframes + typing animation */}
      <style>{`
        @keyframes finny-ring-pulse1 {
          0% { transform: translate(-50%,-50%) scale(0.7); opacity: 0.55; }
          50% { transform: translate(-50%,-50%) scale(1.15); opacity: 0.18; }
          100% { transform: translate(-50%,-50%) scale(0.7); opacity: 0.55; }
        }
        @keyframes finny-ring-pulse2 {
          0% { transform: translate(-50%,-50%) scale(0.85); opacity: 0.4; }
          50% { transform: translate(-50%,-50%) scale(1.3); opacity: 0.1; }
          100% { transform: translate(-50%,-50%) scale(0.85); opacity: 0.4; }
        }
        @keyframes finny-ring-pulse3 {
          0% { transform: translate(-50%,-50%) scale(1); opacity: 0.3; }
          50% { transform: translate(-50%,-50%) scale(1.5); opacity: 0.06; }
          100% { transform: translate(-50%,-50%) scale(1); opacity: 0.3; }
        }
        @keyframes finny-ring-spin {
          from { transform: translate(-50%,-50%) rotate(0deg); }
          to { transform: translate(-50%,-50%) rotate(360deg); }
        }
        @keyframes typing-dot {
          0%, 60%, 100% { opacity: 0.3; transform: translateY(0); }
          30% { opacity: 1; transform: translateY(-4px); }
        }
        .typing-dot:nth-child(1) { animation: typing-dot 1.2s ease-in-out infinite 0s; }
        .typing-dot:nth-child(2) { animation: typing-dot 1.2s ease-in-out infinite 0.2s; }
        .typing-dot:nth-child(3) { animation: typing-dot 1.2s ease-in-out infinite 0.4s; }
        @keyframes voice-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(99,102,241,0.3); }
          50% { box-shadow: 0 0 0 6px rgba(99,102,241,0); }
        }
        .voice-active { animation: voice-pulse 1.5s ease-in-out infinite; }
      `}</style>

      {/* Floating Guide Robot with holographic AI rings */}
      <motion.button
        onClick={() => { setIsOpen(!isOpen); stopSpeaking() }}
        className="fixed z-[80] flex items-center justify-center cursor-pointer"
        style={{
          bottom: 'max(1.5rem, env(safe-area-inset-bottom, 1.5rem))',
          left: 'max(1.5rem, env(safe-area-inset-left, 1.5rem))',
          width: 'clamp(90px, 12vw, 120px)',
          height: 'clamp(90px, 12vw, 120px)',
          background: 'transparent',
          border: 'none',
          padding: 0,
        }}
        animate={!isOpen ? {
          y: [0, -8, 0],
          rotate: [0, -3, 0, 3, 0],
        } : {}}
        transition={!isOpen ? {
          y: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
        } : {}}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Guide Robot"
      >
        {/* Holographic rings — behind the robot */}
        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 0 }}>
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            width: '130%', height: '130%',
            borderRadius: '50%',
            border: '1.5px solid rgba(0, 255, 220, 0.45)',
            boxShadow: '0 0 12px 2px rgba(0, 255, 220, 0.15), inset 0 0 12px 2px rgba(0, 255, 220, 0.08)',
            animation: 'finny-ring-pulse1 3s ease-in-out infinite',
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            width: '165%', height: '165%',
            borderRadius: '50%',
            border: '1px solid rgba(57, 255, 100, 0.3)',
            boxShadow: '0 0 16px 3px rgba(57, 255, 100, 0.1), inset 0 0 10px 2px rgba(57, 255, 100, 0.05)',
            animation: 'finny-ring-pulse2 4s ease-in-out infinite 0.8s',
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            width: '200%', height: '200%',
            borderRadius: '50%',
            border: '0.8px solid rgba(0, 220, 180, 0.2)',
            boxShadow: '0 0 20px 4px rgba(0, 220, 180, 0.07)',
            animation: 'finny-ring-pulse3 5s ease-in-out infinite 1.6s',
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            width: '200%', height: '200%',
            borderRadius: '50%',
            border: '0.5px solid rgba(0, 255, 200, 0.08)',
            animation: 'finny-ring-spin 20s linear infinite',
          }} />
        </div>

        {/* Robot image — front and prominent */}
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              className="relative"
              style={{ zIndex: 1 }}
            >
              <img
                src="/guide-robot.png"
                alt="Close guide"
                className="w-full h-full object-contain"
              />
              <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-red-500 flex items-center justify-center shadow-lg">
                <X size={14} className="text-white" />
              </span>
            </motion.div>
          ) : (
            <motion.div
              key="bot"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              style={{ zIndex: 1 }}
            >
              <img
                src="/guide-robot.png"
                alt="Guide Robot — click to get help"
                className="w-full h-full object-contain"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-24 left-6 z-[80] w-[360px] max-w-[calc(100vw-3rem)] rounded-2xl overflow-hidden flex flex-col"
            style={{
              background: 'linear-gradient(180deg, #0F1729 0%, #0A0F1C 100%)',
              border: '1px solid rgba(99,102,241,0.2)',
              boxShadow: '0 25px 60px rgba(0,0,0,0.5), 0 0 40px rgba(99,102,241,0.1)',
              height: 'min(520px, calc(100vh - 180px))',
            }}
          >
            {/* Header */}
            <div className="px-4 py-3 flex items-center gap-3 border-b border-white/5"
              style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.1))' }}>
              <div className="relative">
                <img src="/guide-robot.png" alt="Guide Robot" className="w-10 h-10 object-contain flex-shrink-0" />
                {/* Online dot */}
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-400 border-2 border-[#0F1729]" />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-bold text-sm">AI Finance Guide</h3>
                <p className="text-white/40 text-[10px]">{voiceOn ? '🔊 Voice ON' : 'Multilingual • Always free'}</p>
              </div>
              {/* Voice toggle */}
              <button
                onClick={toggleVoice}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                  voiceOn
                    ? 'bg-indigo-500/30 text-indigo-300 voice-active'
                    : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60'
                }`}
                title={voiceOn ? 'Turn off voice' : 'Turn on voice — robot reads messages aloud'}
              >
                {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
              {/* Language picker */}
              <div className="relative">
                <button
                  onClick={() => setShowLangPicker(!showLangPicker)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-xs text-white/60"
                >
                  <span>{currentLang.flag}</span>
                  <Globe size={12} />
                  <ChevronDown size={10} className={`transition-transform ${showLangPicker ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence>
                  {showLangPicker && (
                    <motion.div
                      initial={{ opacity: 0, y: -5, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -5, scale: 0.95 }}
                      className="absolute right-0 top-full mt-1 w-44 rounded-xl overflow-hidden z-50 border border-white/10"
                      style={{ background: '#131B2E', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
                    >
                      {LANGUAGES.map(l => (
                        <button
                          key={l.code}
                          onClick={() => changeLang(l.code)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors ${
                            l.code === lang ? 'bg-indigo-500/20 text-indigo-300' : 'text-white/60 hover:bg-white/5'
                          }`}
                        >
                          <span className="text-base">{l.flag}</span>
                          <span>{l.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {messages.map(msg => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] bg-indigo-500/20 border border-indigo-500/20 text-white/90 px-3.5 py-2 rounded-2xl rounded-br-md text-xs leading-relaxed">
                      {msg.text}
                    </div>
                  ) : msg.isTyping ? (
                    /* Typing indicator */
                    <div className="max-w-[85%] flex gap-2">
                      <div className="w-6 h-6 rounded-lg flex-shrink-0 flex items-center justify-center mt-0.5"
                        style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}>
                        <Sparkles size={10} className="text-white" />
                      </div>
                      <div className="bg-white/5 border border-white/5 px-4 py-2.5 rounded-2xl rounded-bl-md flex items-center gap-1">
                        <span className="typing-dot w-1.5 h-1.5 rounded-full bg-indigo-400/60" />
                        <span className="typing-dot w-1.5 h-1.5 rounded-full bg-indigo-400/60" />
                        <span className="typing-dot w-1.5 h-1.5 rounded-full bg-indigo-400/60" />
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-[85%] flex gap-2 group">
                      <div className="w-6 h-6 rounded-lg flex-shrink-0 flex items-center justify-center mt-0.5"
                        style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}>
                        <Sparkles size={10} className="text-white" />
                      </div>
                      <div className="relative">
                        <div className="bg-white/5 border border-white/5 text-white/70 px-3.5 py-2 rounded-2xl rounded-bl-md text-xs leading-relaxed whitespace-pre-line">
                          {msg.text}
                        </div>
                        {/* Speak button — visible on hover or when voice is on */}
                        {voiceOn && (
                          <button
                            onClick={() => speakMessage(msg.text)}
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-indigo-500/20 hover:bg-indigo-500/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Read aloud"
                          >
                            <Volume2 size={8} className="text-indigo-300" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Replies */}
            <div className="px-3 py-2 border-t border-white/5 overflow-x-auto">
              <div className="flex gap-1.5 flex-wrap">
                {QUICK_REPLIES[lang]?.slice(0, 6).map((qr, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(GUIDE_TOPICS[i]?.title[lang] || qr)}
                    className="text-[10px] px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300/70 hover:text-indigo-300 border border-indigo-500/10 transition-all whitespace-nowrap"
                  >
                    {GUIDE_TOPICS[i]?.icon} {qr}
                  </button>
                ))}
              </div>
            </div>

            {/* Input */}
            <div className="px-3 py-2.5 border-t border-white/5">
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSend()}
                  placeholder={
                    lang === 'ur' ? 'اپنا سوال لکھیں...' :
                    lang === 'ar' ? 'اكتب سؤالك...' :
                    'Type your question...'
                  }
                  className="flex-1 bg-white/5 border border-white/8 rounded-xl px-3.5 py-2 text-xs text-white/80 placeholder-white/25 focus:outline-none focus:border-indigo-400/40 transition-colors"
                />
                <button
                  onClick={() => handleSend()}
                  disabled={!input.trim()}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                    input.trim()
                      ? 'bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30'
                      : 'bg-white/5 text-white/20 cursor-not-allowed'
                  }`}
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
