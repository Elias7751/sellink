import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import {
  ShoppingBag,
  Store,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  MapPin,
  CreditCard,
  Bell,
  Sun,
  Moon,
  ArrowLeft,
  BarChart3,
  MessageCircle,
  Link2,
  ChevronDown,
  Layers,
  Clock,
  Headphones
} from 'lucide-react';
import axios from 'axios';
import './index.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

// Navbar Component
const Navbar = ({ theme, toggleTheme }) => {
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container nav-container">
        <Link to="/" className="brand-logo">
          <span className="brand-mark">S</span>
          <span>Sellink <span style={{ fontWeight: 400, fontSize: '0.9rem', color: 'var(--text-muted)' }}>| سيلينك</span></span>
        </Link>

        <div className="nav-links">
          <Link to="/" className={location.pathname === '/' ? 'active' : ''}>الرئيسية</Link>
          <a href="/#ecosystem">الحلول والمزايا</a>
          <a href="/#pricing">الباقات</a>
          <Link to="/merchant-guide" className={location.pathname === '/merchant-guide' ? 'active' : ''}>دليل التاجر</Link>
          <Link to="/customer-guide" className={location.pathname === '/customer-guide' ? 'active' : ''}>دليل العميل</Link>
        </div>

        <div className="nav-actions">
          <button
            onClick={toggleTheme}
            className="theme-toggle"
            aria-label="تبديل المظهر"
            title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link to="/merchant-guide" className="btn btn-primary">
            افتح متجرك
          </Link>
        </div>
      </div>
    </nav>
  );
};

// Enterprise Interactive Product Mockup
const EnterpriseMockup = () => (
  <div className="mockup-wrapper">
    <div className="mockup-window">
      <div className="mockup-topbar">
        <div className="mockup-dots">
          <span />
          <span />
          <span />
        </div>
        <div className="mockup-url">sellink.com/alshami-electronics</div>
      </div>

      <div className="mockup-body">
        <div className="mockup-stats-row">
          <div className="mockup-stat">
            <div className="mockup-stat-label">مبيعات اليوم</div>
            <div className="mockup-stat-value">485,000 ر.ي</div>
            <div className="mockup-stat-trend">+18.4% مقارنة بالأمس</div>
          </div>
          <div className="mockup-stat">
            <div className="mockup-stat-label">الطلبات النشطة</div>
            <div className="mockup-stat-value">24 طلب</div>
            <div className="mockup-stat-trend">تحديث لحظي</div>
          </div>
          <div className="mockup-stat">
            <div className="mockup-stat-label">معدل التقييم</div>
            <div className="mockup-stat-value">4.9 / 5</div>
            <div className="mockup-stat-trend">متجر موثّق</div>
          </div>
        </div>

        <div className="mockup-orders-card">
          <div className="mockup-orders-header">
            <span>أحدث الطلبات الواردة</span>
            <span style={{ color: 'var(--brand-primary)', fontSize: '0.78rem' }}>مزامنة فورية</span>
          </div>
          <div className="mockup-order-row">
            <div>
              <div style={{ fontWeight: 600 }}>طلب #ORD-84920 — صنعاء، حدة</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>3 منتجات • الدفع عند الاستلام</div>
            </div>
            <span className="status-pill success">تم التأكيد عبر واتساب</span>
          </div>
          <div className="mockup-order-row">
            <div>
              <div style={{ fontWeight: 600 }}>طلب #ORD-84919 — عدن، المنصورة</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>منتج واحد • توصيل سريع</div>
            </div>
            <span className="status-pill warning">قيد التجهيز</span>
          </div>
        </div>
      </div>
    </div>

    <div className="mockup-floating-card">
      <div className="floating-icon-box">
        <MessageCircle size={20} />
      </div>
      <div>
        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>ربط مباشر مع واتساب</div>
        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>إرسال الفاتورة وتفاصيل الطلب بضغطة زر</div>
      </div>
    </div>
  </div>
);

// Home Page
const Home = () => {
  const [activeTab, setActiveTab] = useState('merchant');
  const [openFaq, setOpenFaq] = useState(0);

  const merchantFeatures = [
    {
      icon: <Link2 size={22} />,
      title: 'رابط خاص وهوية مستقلة لمتجرك',
      desc: 'احصل على رابط فرعي مخصص لمتجرك مع شعار وغلاف وسياسة توصيل مستقلة ومناطق تغطية محددة.'
    },
    {
      icon: <MessageCircle size={22} />,
      title: 'إتمام وتأكيد الطلبات عبر واتساب',
      desc: 'تكامل عملي يلائم طبيعة السوق المحلي؛ تصل تفاصيل السلة والعنوان منسقة جاهزة للتأكيد المباشر.'
    },
    {
      icon: <BarChart3 size={22} />,
      title: 'إدارة المخزون والتقارير المالية',
      desc: 'تحكم كامل بالمنتجات والخصائص المتغيرة، خصم آلي من المخزون، وكوبونات خصم وتقارير أرباح دقيقة.'
    }
  ];

  const customerFeatures = [
    {
      icon: <MapPin size={22} />,
      title: 'اكتشف المتاجر الموثوقة في مدينتك',
      desc: 'تصفح مئات المتاجر المصنفة حسب المدينة والمنطقة مع معرفة الحد الأدنى للطلب ورسوم التوصيل مسبقاً.'
    },
    {
      icon: <ShoppingBag size={22} />,
      title: 'سلة مشتريات ذكية وخيارات متعددة',
      desc: 'أضف منتجاتك باختلاف مقاساتها وألوانها، وطبق كوبونات الخصم الفورية قبل تأكيد الطلب.'
    },
    {
      icon: <Bell size={22} />,
      title: 'تتبع لحظي ودفع مرن عند الاستلام',
      desc: 'استلم إشعارات فورية بكل تحديث في حالة طلبك من التجهيز وحتى الوصول لباب منزلك.'
    }
  ];

  const faqs = [
    {
      q: 'هل أحتاج إلى خبرة تقنية لفتح متجري على منصة سيلينك؟',
      a: 'لا إطلاقاً. تم تصميم تطبيق التاجر ولوحة الإدارة لتكون بديهية بالكامل؛ يمكنك إنشاء متجرك، إضافة منتجاتك، وتحديد مناطق التوصيل في أقل من 10 دقائق.'
    },
    {
      q: 'كيف تتم عمليات الدفع واستلام الطلبات؟',
      a: 'تدعم المنصة الدفع عند الاستلام بشكل أساسي، مع توليد رسالة طلب منسقة ورابط تواصل مباشر عبر واتساب بين العميل والتاجر لتسريع التأكيد والتوصيل.'
    },
    {
      q: 'هل يمكنني الترقية أو تغيير باقة الاشتراك لاحقاً؟',
      a: 'نعم، يمكنك البدء بالباقة المجانية لتجربة المنصة وإضافة حتى 10 منتجات، ثم الترقية في أي وقت إلى الباقة الأساسية أو المميزة بمرونة تامة.'
    },
    {
      q: 'كيف تضمن سيلينك موثوقية المتاجر وجودة الخدمة؟',
      a: 'تخضع كافة طلبات تسجيل المتاجر الجديدة لمراجعة وتوثيق من فريق الإدارة قبل تفعيلها، كما نوفر نظام تقييمات حقيقي وتذاكر دعم فني لحماية جميع الأطراف.'
    }
  ];

  return (
    <>
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-grid-bg" />
        <div className="container hero-layout">
          <div>
            <div className="hero-badge">
              <ShieldCheck size={16} />
              <span>البنية التحتية الأولى للتجارة الرقمية في السوق المحلي</span>
            </div>
            <h1 className="hero-title">
              أطلق متجرك الرقمي ووسّع مبيعاتك <span>بثقة واحترافية</span>
            </h1>
            <p className="hero-subtitle">
              منصة متكاملة تجمع بين تطبيق احترافي للعملاء، وتطبيق عمليات متكامل للتجار، مع ربط ذكي عبر واتساب وإدارة مرنة للمدن والتوصيل.
            </p>
            <div className="hero-cta">
              <Link to="/merchant-guide" className="btn btn-primary btn-lg">
                <Store size={19} />
                ابدأ كتاجر الآن
              </Link>
              <Link to="/customer-guide" className="btn btn-secondary btn-lg">
                <Smartphone size={19} />
                استكشف تطبيق العميل
              </Link>
            </div>
            <div className="hero-trust-notes">
              <span><CheckCircle2 size={16} /> تسجيل وتأسيس مجاني</span>
              <span><CheckCircle2 size={16} /> بدون عمولات خفية</span>
              <span><CheckCircle2 size={16} /> دعم فني وتوثيق للمتاجر</span>
            </div>
          </div>

          <EnterpriseMockup />
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="metrics-strip">
        <div className="container metrics-grid">
          <div className="metric-item">
            <h3>+500</h3>
            <p>متجر موثّق ونشط</p>
          </div>
          <div className="metric-item">
            <h3>99.9%</h3>
            <p>استقرار وتوافر للخدمة</p>
          </div>
          <div className="metric-item">
            <h3>+12</h3>
            <p>محافظة ومنطقة تغطية</p>
          </div>
          <div className="metric-item">
            <h3>24/7</h3>
            <p>مراقبة ودعم فني متواصل</p>
          </div>
        </div>
      </section>

      {/* Dual Ecosystem Section */}
      <section id="ecosystem" className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-eyebrow">منظومة متكاملة</span>
            <h2 className="section-title">حلول مصممة لكل طرف في العملية التجارية</h2>
            <p className="section-desc">
              سواء كنت تدير علامتك التجارية أو تتسوق لاحتياجاتك اليومية، توفر سيلينك أدوات دقيقة تضمن سرعة الإنجاز.
            </p>
            <div style={{ marginTop: '28px' }}>
              <div className="tabs-control">
                <button
                  className={`tab-btn ${activeTab === 'merchant' ? 'active' : ''}`}
                  onClick={() => setActiveTab('merchant')}
                >
                  <Store size={17} />
                  لأصحاب المتاجر
                </button>
                <button
                  className={`tab-btn ${activeTab === 'customer' ? 'active' : ''}`}
                  onClick={() => setActiveTab('customer')}
                >
                  <ShoppingBag size={17} />
                  للعملاء والمتسوقين
                </button>
              </div>
            </div>
          </div>

          <div className="cards-grid-3">
            {(activeTab === 'merchant' ? merchantFeatures : customerFeatures).map((item, idx) => (
              <div key={idx} className="enterprise-card">
                <div className="card-icon">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture / Why Us */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-header">
            <span className="section-eyebrow">معايير المؤسسات الكبرى</span>
            <h2 className="section-title">بنية تقنية موثوقة تواكب نمو أعمالك</h2>
          </div>

          <div className="cards-grid-3">
            <div className="enterprise-card">
              <div className="card-icon"><Layers size={22} /></div>
              <h3>أداء عالٍ واستجابة فورية</h3>
              <p>معمارية برمجية حديثة مدعومة بتخزين مؤقت متقدم (Redis) لضمان سرعة تصفح المنتجات حتى في أوقات الذروة.</p>
            </div>
            <div className="enterprise-card">
              <div className="card-icon"><Clock size={22} /></div>
              <h3>تحديثات وإشعارات لحظية</h3>
              <p>نظام إشعارات فورية عبر الهاتف ولوحة التحكم لمتابعة كل طلب جديد أو تغيير في حالة التوصيل دون تأخير.</p>
            </div>
            <div className="enterprise-card">
              <div className="card-icon"><Headphones size={22} /></div>
              <h3>نظام تذاكر ورقابة متكامل</h3>
              <p>مركز دعم فني مدمج داخل التطبيقات مع سجل تدقيق شامل يضمن الشفافية وحفظ حقوق التاجر والعميل.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Plans */}
      <section id="pricing" className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-eyebrow">خطط الاشتراك للتجار</span>
            <h2 className="section-title">باقات مرنة تناسب حجم متجرك وطموحك</h2>
            <p className="section-desc">ابدأ مجاناً وقم بالترقية عندما ينمو حجم مبيعاتك وعدد منتجاتك.</p>
          </div>

          <div className="pricing-grid">
            <div className="pricing-card">
              <div className="pricing-name">الخطة المجانية</div>
              <div className="pricing-desc">مثالية للتجربة والمتاجر الناشئة</div>
              <div className="pricing-price">$0 <span>/ شهرياً</span></div>
              <ul className="pricing-features">
                <li><CheckCircle2 size={17} /> إضافة حتى 10 منتجات</li>
                <li><CheckCircle2 size={17} /> رابط متجر مخصص</li>
                <li><CheckCircle2 size={17} /> استقبال الطلبات عبر واتساب</li>
                <li><CheckCircle2 size={17} /> تقارير مبيعات مبسطة</li>
              </ul>
              <Link to="/merchant-guide" className="btn btn-secondary">ابدأ مجاناً</Link>
            </div>

            <div className="pricing-card featured">
              <span className="pricing-badge">الأكثر اختياراً</span>
              <div className="pricing-name">الخطة الأساسية</div>
              <div className="pricing-desc">مصممة للمتاجر المتوسطة والنامية</div>
              <div className="pricing-price">$10 <span>/ شهرياً</span></div>
              <ul className="pricing-features">
                <li><CheckCircle2 size={17} /> إضافة حتى 100 منتج</li>
                <li><CheckCircle2 size={17} /> إنشاء كوبونات الخصم والعروض</li>
                <li><CheckCircle2 size={17} /> تقارير مبيعات متقدمة</li>
                <li><CheckCircle2 size={17} /> أولوية في الدعم الفني</li>
              </ul>
              <Link to="/merchant-guide" className="btn btn-primary">اشترك في الأساسية</Link>
            </div>

            <div className="pricing-card">
              <div className="pricing-name">الخطة المميزة</div>
              <div className="pricing-desc">للعلامات التجارية الكبرى والشركات</div>
              <div className="pricing-price">$30 <span>/ شهرياً</span></div>
              <ul className="pricing-features">
                <li><CheckCircle2 size={17} /> منتجات وعروض غير محدودة</li>
                <li><CheckCircle2 size={17} /> شارة التميز والظهور الأول في المنصة</li>
                <li><CheckCircle2 size={17} /> تحليلات مبيعات تفصيلية</li>
                <li><CheckCircle2 size={17} /> دعم فني مخصص 24/7</li>
              </ul>
              <Link to="/merchant-guide" className="btn btn-dark">تواصل للاشتراك</Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-header">
            <span className="section-eyebrow">الأسئلة الشائعة</span>
            <h2 className="section-title">إجابات واضحة لأبرز استفساراتكم</h2>
          </div>

          <div className="faq-list">
            {faqs.map((faq, idx) => (
              <div key={idx} className="faq-item">
                <button
                  className="faq-question"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    size={19}
                    style={{
                      transform: openFaq === idx ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease',
                      flexShrink: 0
                    }}
                  />
                </button>
                {openFaq === idx && (
                  <div className="faq-answer">{faq.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-banner">
            <h2>جاهز لنقل تجارتك إلى المستوى التالي؟</h2>
            <p>انضم اليوم إلى مئات التجار الذين يديرون مبيعاتهم وطلباتهم بكفاءة عالية عبر منصة Sellink.</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <Link to="/merchant-guide" className="btn btn-primary btn-lg">
                أنشئ متجرك الآن
                <ArrowLeft size={18} />
              </Link>
              <Link to="/customer-guide" className="btn btn-secondary btn-lg">
                دليل المستخدم
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

// Customer Guide Page
const CustomerGuide = ({ content }) => (
  <div className="page-container">
    <div className="container">
      <div className="page-header">
        <h1>دليل <span style={{ color: 'var(--brand-primary)' }}>العميل</span></h1>
        <p style={{ color: 'var(--text-secondary)' }}>خطوات بسيطة للتسوق من أفضل المتاجر المحلية بأمان وسهولة.</p>
      </div>

      {content ? (
        <div className="policy-content" dangerouslySetInnerHTML={{ __html: content }} />
      ) : (
        <div className="steps-grid">
          {[
            { icon: <Smartphone size={22} />, title: '1. تحميل التطبيق وإنشاء الحساب', desc: 'قم بتحميل تطبيق Sellink للعملاء وأنشئ حسابك برقم هاتفك في ثوانٍ.' },
            { icon: <MapPin size={22} />, title: '2. تحديد المدينة والمنطقة', desc: 'اختر موقعك بدقة لعرض المتاجر المتاحة للتوصيل في نطاق منطقتك.' },
            { icon: <ShoppingBag size={22} />, title: '3. تصفح المنتجات وإضافتها للسلة', desc: 'استعرض آلاف المنتجات، اختر المقاس أو اللون المناسب، وطبق كوبونات الخصم.' },
            { icon: <CreditCard size={22} />, title: '4. إتمام وتأكيد الطلب', desc: 'اختر طريقة الدفع المناسبة (الدفع عند الاستلام متاح) وأكد طلبك مباشرة.' },
            { icon: <Bell size={22} />, title: '5. تتبع حالة الطلب لحظياً', desc: 'تابع مراحل تجهيز وشحن طلبك عبر الإشعارات الفورية حتى استلامه.' }
          ].map((step, index) => (
            <div key={index} className="step-card">
              <div className="step-icon">{step.icon}</div>
              <div>
                <h3 style={{ marginBottom: '6px', fontSize: '1.1rem' }}>{step.title}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);

// Merchant Guide Page
const MerchantGuide = ({ content }) => (
  <div className="page-container">
    <div className="container">
      <div className="page-header">
        <h1>دليل <span style={{ color: 'var(--brand-primary)' }}>التاجر</span></h1>
        <p style={{ color: 'var(--text-secondary)' }}>ابدأ رحلتك التجارية الرقمية وأدر متجرك باحترافية.</p>
      </div>

      {content ? (
        <div className="policy-content" dangerouslySetInnerHTML={{ __html: content }} />
      ) : (
        <div className="steps-grid">
          {[
            { icon: <Store size={22} />, title: '1. تسجيل بيانات المتجر', desc: 'حمل تطبيق Sellink Business، وأدخل اسم متجرك، الشعار، رقم الواتساب، ومناطق التوصيل.' },
            { icon: <CheckCircle2 size={22} />, title: '2. التوثيق والمراجعة', desc: 'تراجع إدارة المنصة طلبك لتوثيق المتجر ومنحك شارة الاعتماد الرسمية.' },
            { icon: <ShoppingBag size={22} />, title: '3. إضافة المنتجات والخصائص', desc: 'ارفع صور منتجاتك، وحدد الأسعار والكميات المتاحة في المخزون بمرونة.' },
            { icon: <Bell size={22} />, title: '4. استقبال وإدارة الطلبات', desc: 'تصل إشعارات الطلبات فورياً مع تفاصيل العميل والعنوان لتأكيدها عبر التطبيق وواتساب.' },
            { icon: <BarChart3 size={22} />, title: '5. متابعة الأرباح والنمو', desc: 'راقب إحصائيات المبيعات، أطلق حملات عروض، وطوّر باقتك مع توسع تجارتك.' }
          ].map((step, index) => (
            <div key={index} className="step-card">
              <div className="step-icon">{step.icon}</div>
              <div>
                <h3 style={{ marginBottom: '6px', fontSize: '1.1rem' }}>{step.title}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);

// Privacy Policy Page
const PrivacyPolicy = ({ content }) => (
  <div className="page-container">
    <div className="container">
      <div className="page-header">
        <h1>سياسة <span style={{ color: 'var(--brand-primary)' }}>الخصوصية</span></h1>
      </div>

      <div className="policy-content">
        {content ? (
          <div dangerouslySetInnerHTML={{ __html: content }} />
        ) : (
          <>
            <h2>1. جمع المعلومات</h2>
            <p>نحن في Sellink نقوم بجمع المعلومات التي تقدمها لنا مباشرة عند إنشاء حساب، مثل الاسم، رقم الهاتف، والعنوان، وذلك لتقديم خدمات التوصيل والتواصل بدقة.</p>

            <h2>2. استخدام المعلومات</h2>
            <p>نستخدم بياناتك لتشغيل خدمات المنصة وتحسينها، معالجة الطلبات، وتوفير الدعم الفني وإشعارات حالة الطلبات.</p>

            <h2>3. مشاركة المعلومات</h2>
            <p>لا نقوم ببيع أو تأجير بياناتك الشخصية لأي طرف ثالث. تقتصر المشاركة على البيانات الضرورية لإتمام التوصيل بين التاجر والعميل.</p>

            <h2>4. أمن البيانات</h2>
            <p>نطبق معايير حماية وتشفير متقدمة للاتصالات وكلمات المرور لحماية الحسابات من أي وصول غير مصرح به.</p>

            <h2>5. حقوق المستخدم</h2>
            <p>يحق لك الوصول إلى بياناتك، تعديلها، أو طلب حذف حسابك في أي وقت من خلال إعدادات التطبيق أو التواصل مع الدعم الفني.</p>
          </>
        )}
      </div>
    </div>
  </div>
);

// Terms and Conditions Page
const TermsConditions = ({ content }) => (
  <div className="page-container">
    <div className="container">
      <div className="page-header">
        <h1>الشروط <span style={{ color: 'var(--brand-primary)' }}>والأحكام</span></h1>
      </div>

      <div className="policy-content">
        {content ? (
          <div dangerouslySetInnerHTML={{ __html: content }} />
        ) : (
          <>
            <h2>1. قبول الشروط</h2>
            <p>باستخدامك لمنصة وتطبيقات Sellink، فإنك توافق على الالتزام بجميع الشروط والأحكام المنظمة للعمل التجاري داخل المنصة.</p>

            <h2>2. حساب المستخدم</h2>
            <p>يتحمل المستخدم مسؤولية الحفاظ على سرية بيانات الدخول الخاصة به وكافة الأنشطة التي تتم عبر حسابه.</p>

            <h2>3. التزامات التاجر</h2>
            <p>يلتزم التجار بتقديم معلومات وأسعار دقيقة للمنتجات، والالتزام بسياسات التوصيل المعلنة، وعدم عرض أي سلع مخالفة للقانون.</p>

            <h2>4. سياسة الإرجاع والاسترداد</h2>
            <p>تخضع عمليات الاستبدال والاسترجاع لسياسة كل متجر الموضحة في صفحته، وتوفر المنصة نظام تذاكر دعم للمساعدة في حل النزاعات.</p>

            <h2>5. التعديلات</h2>
            <p>تحتفظ إدارة Sellink بحق تحديث هذه الشروط بما يخدم استقرار المنصة، مع إشعار المستخدمين بأي تغييرات جوهرية.</p>
          </>
        )}
      </div>
    </div>
  </div>
);

// Footer Component
const Footer = () => (
  <footer className="footer">
    <div className="container">
      <div className="footer-grid">
        <div>
          <Link to="/" className="brand-logo">
            <span className="brand-mark">S</span>
            <span>Sellink</span>
          </Link>
          <p className="footer-text">
            البنية التحتية الرقمية المتكاملة لتمكين التجار وتقديم تجربة تسوق موثوقة وسريعة للعملاء.
          </p>
        </div>
        <div className="footer-col">
          <h4>المنصة</h4>
          <ul>
            <li><Link to="/">الرئيسية</Link></li>
            <li><a href="/#ecosystem">الحلول والمزايا</a></li>
            <li><a href="/#pricing">باقات الاشتراك</a></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>الأدلة والقوانين</h4>
          <ul>
            <li><Link to="/merchant-guide">دليل التاجر</Link></li>
            <li><Link to="/customer-guide">دليل العميل</Link></li>
            <li><Link to="/privacy-policy">سياسة الخصوصية</Link></li>
            <li><Link to="/terms-conditions">الشروط والأحكام</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>التواصل والدعم</h4>
          <ul>
            <li>support@sellink.com</li>
            <li dir="ltr" style={{ textAlign: 'right' }}>+967 777 000 000</li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Sellink Platform. جميع الحقوق محفوظة.</span>
        <span>مصمم بمعايير التجارة الرقمية الحديثة</span>
      </div>
    </div>
  </footer>
);

// Scroll to top on route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// Main App Component
function App() {
  const [settings, setSettings] = useState({});
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  useEffect(() => {
    if (theme === 'dark') {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/settings`, { timeout: 4000 });
        if (res.data?.data) {
          setSettings(res.data.data);
        }
      } catch {
        // Fallback silently to default static content if API is offline
      }
    };
    fetchSettings();
  }, []);

  return (
    <Router>
      <ScrollToTop />
      <div className="app-wrapper">
        <Navbar theme={theme} toggleTheme={toggleTheme} />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/customer-guide" element={<CustomerGuide content={settings.customer_guide} />} />
            <Route path="/merchant-guide" element={<MerchantGuide content={settings.merchant_guide} />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy content={settings.privacy_policy} />} />
            <Route path="/terms-conditions" element={<TermsConditions content={settings.terms_conditions} />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

export default App;
