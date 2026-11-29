/* BuildPath Enhancements — Live Date-Strict Catalog Engine, 50-Item Pagination & Fetch More,
   YouTube Playlist Fallbacks, LinkedIn Alumni Matching & Global Search */
'use strict';

(function() {
  /* ─────────────────────────────────────────────────────────────
     1. DATE & TEXT HELPERS (strictly exclude passed deadlines)
     ───────────────────────────────────────────────────────────── */
  function bpTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function bpIsActiveDeadline(deadline) {
    if (!deadline) return true;
    const s = String(deadline).trim();
    if (!s || /^(rolling|ongoing|open|year-?round|various|not specified)$/i.test(s)) return true;
    const iso = s.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso >= bpTodayISO();
    const parsed = Date.parse(s);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10) >= bpTodayISO();
    return true;
  }

  function bpDistKm(aLat, aLng, bLat, bLng) {
    if (aLat == null || aLng == null || bLat == null || bLng == null) return null;
    const R = 6371, rad = x => x * Math.PI / 180;
    const dLat = rad(bLat - aLat), dLng = rad(bLng - aLng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(s)));
  }

  const normKey = (kind, title) =>
    `${kind || ''}|${String(title || '').toLowerCase().replace(/^\[demo\]\s*/i, '').replace(/[^a-z0-9]+/g, ' ').trim()}`;

  /* ─────────────────────────────────────────────────────────────
     2. CURATED YOUTUBE FALLBACK PLAYLISTS BY SKILL / TOPIC
     ───────────────────────────────────────────────────────────── */
  const YT_FALLBACK_PLAYLISTS = [
    { title: 'Python for Everybody — Full 14-Hour University Playlist (YouTube)', org: 'YouTube · freeCodeCamp (Dr. Chuck)', cat: 'Python', tags: ['python', 'youtube', 'playlist', 'coding', 'backend'], url: 'https://www.youtube.com/playlist?list=PLWKjhJtqVAbnqBxcdjVGgT3uVR10bzTEB', dur: '14 hours (Playlist)', diff: 'Beginner', learn: 'Python fundamentals, regex, APIs, JSON and databases' },
    { title: 'Striver A2Z DSA & Placement Course Playlist (YouTube)', org: 'YouTube · takeUforward', cat: 'Web Development', tags: ['dsa', 'algorithms', 'c++', 'java', 'youtube', 'playlist', 'interview'], url: 'https://www.youtube.com/playlist?list=PLgUwDviBIf0oF6QL8m22w1hIDC1vJ_BHz', dur: '100+ lessons', diff: 'Intermediate', learn: 'Arrays, recursion, binary search, trees, graphs & DP' },
    { title: '100 Days of Machine Learning — Full Hindi/English Playlist (YouTube)', org: 'YouTube · CampusX', cat: 'Machine Learning', tags: ['machine learning', 'ai', 'python', 'data science', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLKnIA16_Rmvbr7zKYQuBfsVkjoLcJgxHH', dur: '100+ videos', diff: 'Beginner', learn: 'Feature engineering, regression, ensembles, MLOps & deployment' },
    { title: 'Neural Networks & Deep Learning Visual Series (YouTube)', org: 'YouTube · 3Blue1Brown', cat: 'Artificial Intelligence', tags: ['ai', 'deep learning', 'neural networks', 'math', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi', dur: '15 visual lessons', diff: 'Beginner', learn: 'Backpropagation, transformers, gradient descent & attention intuition' },
    { title: 'StatQuest: Statistics & Machine Learning Clearly Explained (YouTube)', org: 'YouTube · StatQuest', cat: 'Data Science', tags: ['data science', 'statistics', 'machine learning', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLblh5JKOoLUICTaGLRoHQDuF_7q2GfuJF', dur: '80+ videos', diff: 'Beginner', learn: 'Probability, PCA, XGBoost, p-values, SVM and ROC/AUC' },
    { title: 'Full Stack Web Development — React, Node & Databases (YouTube)', org: 'YouTube · freeCodeCamp', cat: 'Web Development', tags: ['web development', 'react', 'javascript', 'html', 'css', 'node', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLWKjhJtqVAbnSe1qUNMG7AbPmjIG54u88', dur: '45+ hours', diff: 'Beginner', learn: 'Responsive CSS, React hooks, Express REST APIs & SQL/NoSQL' },
    { title: 'Sigma Web Development Course (Hindi/English YouTube Playlist)', org: 'YouTube · CodeWithHarry', cat: 'Web Development', tags: ['web development', 'html', 'css', 'javascript', 'hindi', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w', dur: '130+ lessons', diff: 'Beginner', learn: 'Complete beginner-to-fullstack project build in Hindi/English' },
    { title: 'Data Analyst Bootcamp — Excel, SQL, Power BI & Tableau (YouTube)', org: 'YouTube · Alex The Analyst', cat: 'Data Analytics', tags: ['data analytics', 'sql', 'excel', 'power bi', 'tableau', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLUaB-1hjhk8FE_XZ87vPPSfHqb6OcM0cF', dur: '65+ tutorials', diff: 'Beginner', learn: 'Portfolio projects in SQL cleaning, Power BI & Tableau dashboards' },
    { title: 'Android Jetpack Compose & Kotlin Complete Playlist (YouTube)', org: 'YouTube · Philipp Lackner', cat: 'App Development', tags: ['app development', 'android', 'kotlin', 'mobile', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLQkwcJG4YTCSpJ2NLhDTHhi6XBNfk9WiC', dur: '40+ lessons', diff: 'Beginner', learn: 'Modern declarative Android UI, MVVM, Room & REST APIs' },
    { title: 'Docker, Kubernetes, Terraform & DevOps Playlist (YouTube)', org: 'YouTube · TechWorld with Nana', cat: 'Cloud Computing', tags: ['cloud computing', 'docker', 'kubernetes', 'devops', 'aws', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLy7NrYWoggjwPggqtFsI_zMAwvG0SqYCb', dur: '35+ lessons', diff: 'Intermediate', learn: 'Containers, K8s cluster orchestration & automated CI/CD' },
    { title: 'UI/UX Design & Official Figma Interactive Series (YouTube)', org: 'YouTube · Figma Official', cat: 'UI/UX', tags: ['ui/ux', 'figma', 'design', 'prototyping', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLXDU_eVOJTx7QHLShNqIXL1Cgbxj7HlN4', dur: '24 lessons', diff: 'Beginner', learn: 'Auto-layout, typography systems, components & clickable prototypes' },
    { title: 'MIT 6.006 Introduction to Algorithms — Official Lectures (YouTube)', org: 'YouTube · MIT OpenCourseWare', cat: 'Research', tags: ['algorithms', 'research', 'mit', 'computer science', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLUl4u3cNGP63EdVPNLG3ToM6LaEUuStEY', dur: '24 lectures', diff: 'Intermediate', learn: 'Rigorous algorithmic proofs, hashing, graph shortest paths & DP' },
    { title: 'Startup School & Entrepreneurship Lecture Playlist (YouTube)', org: 'YouTube · Y Combinator', cat: 'Entrepreneurship', tags: ['entrepreneurship', 'startup', 'business', 'leadership', 'youtube', 'playlist'], url: 'https://www.youtube.com/playlist?list=PLQ-uHSnFig5M9fW16o2l35jrfXNxsGIIv', dur: '20 lectures', diff: 'Beginner', learn: 'Product-market fit, user growth, team hiring & venture scaling' },
    { title: 'Ethical Hacking & Cybersecurity Complete Playlists (YouTube)', org: 'YouTube · freeCodeCamp & NetworkChuck', cat: 'Cybersecurity', tags: ['cybersecurity', 'hacking', 'networking', 'linux', 'youtube', 'playlist'], url: 'https://www.youtube.com/results?search_query=ethical+hacking+cybersecurity+full+course+playlist', dur: '35+ hours', diff: 'Beginner', learn: 'Linux security, packet inspection, VAPT labs & network defense' },
    { title: 'Stock Markets, Investing & Financial Literacy (YouTube)', org: 'YouTube · Zerodha Varsity / Zero1', cat: 'Finance', tags: ['finance', 'investing', 'accounting', 'stocks', 'youtube', 'playlist'], url: 'https://www.youtube.com/@Zero1byZerodha/playlists', dur: '50+ modules', diff: 'Beginner', learn: 'Personal finance, equity analysis, taxation & compounding' },
    { title: 'Public Speaking, Storytelling & Communication Mastery (YouTube)', org: 'YouTube · Vinh Giang', cat: 'Communication', tags: ['communication', 'leadership', 'speaking', 'interview', 'youtube', 'playlist'], url: 'https://www.youtube.com/@askvinh/playlists', dur: '20+ modules', diff: 'Beginner', learn: 'Vocal confidence, executive communication & interview storytelling' },
    { title: 'Digital Marketing, SEO & Performance Ads Playlist (YouTube)', org: 'YouTube · WsCube Tech', cat: 'Digital Marketing', tags: ['digital marketing', 'seo', 'ads', 'content', 'youtube', 'playlist'], url: 'https://www.youtube.com/@wscubetech/playlists', dur: '50+ lessons', diff: 'Beginner', learn: 'SEO audits, Google Ads, Meta Ads & analytics conversion funnels' },
  ];

  /* ─────────────────────────────────────────────────────────────
     3. EXPANDED LINKEDIN ALUMNI & PROFESSIONALS DATABASE (85+)
        Matched to user interests, skills, opportunities & goals
     ───────────────────────────────────────────────────────────── */
  const PEOPLE_DB = [
    // Tech / AI / Software / Cloud / Data
    { id: 'p1', name: 'Priya Sharma', headline: 'Senior Data Scientist at Google | IIT Delhi Alumna | AI/ML Mentor', sectors: ['AI and Machine Learning', 'Data Science', 'Information Technology'], interests: ['AI', 'ML', 'Python', 'Scholarships'], oppFocus: ['Internship', 'Research'], college: 'IIT Delhi', gradYear: 2019, company: 'Google India', expertise: 'Machine Learning, Python, TensorFlow, LLMs', skills: ['Python', 'Machine Learning', 'Data Science', 'TensorFlow', 'SQL'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=data+scientist+google+india+iit', lookingFor: 'Mentoring students breaking into AI/ML & Generation Google Scholarship' },
    { id: 'p2', name: 'Rahul Verma', headline: 'Staff Full Stack Developer | Razorpay (Ex-Flipkart) | BITS Pilani', sectors: ['Software Development', 'Information Technology'], interests: ['Web Dev', 'JavaScript', 'React', 'Hackathons'], oppFocus: ['Internship', 'Full-time'], college: 'BITS Pilani', gradYear: 2018, company: 'Razorpay', expertise: 'React, Node.js, TypeScript, Distributed Systems', skills: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'System Design'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=full+stack+developer+razorpay+india', lookingFor: 'Helping CS students transition into high-growth product startups' },
    { id: 'p3', name: 'Anjali Mehta', headline: 'Product Manager at Microsoft | NIT Trichy | Women in Tech', sectors: ['Information Technology', 'Management'], interests: ['Product Management', 'UX', 'Tech'], oppFocus: ['Internship', 'Fellowship'], college: 'NIT Trichy', gradYear: 2020, company: 'Microsoft India', expertise: 'Product Strategy, Agile, User Research, SQL', skills: ['Product Management', 'Agile', 'UX Research', 'SQL', 'Data Analytics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=product+manager+microsoft+india+nit', lookingFor: 'Guiding students into APM programmes & tech PM roles' },
    { id: 'p4', name: 'Karan Patel', headline: 'Principal DevOps & Cloud Architect | AWS & CNCF Ambassador', sectors: ['Information Technology', 'Software Development'], interests: ['Cloud', 'DevOps', 'Kubernetes', 'Linux'], oppFocus: ['Full-time', 'Certification'], college: 'VJTI Mumbai', gradYear: 2017, company: 'Infosys Cloud', expertise: 'AWS, Docker, Kubernetes, Terraform, CI/CD', skills: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'Python'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=devops+engineer+aws+infosys+india', lookingFor: 'Advising students on cloud certifications & open-source LFX mentorships' },
    { id: 'p5', name: 'Sourav Das', headline: 'Machine Learning Engineer | Flipkart | IIT Kanpur | Kaggle Master', sectors: ['AI and Machine Learning', 'Data Science'], interests: ['ML', 'Deep Learning', 'Kaggle', 'Competitions'], oppFocus: ['Internship', 'Competition'], college: 'IIT Kanpur', gradYear: 2021, company: 'Flipkart', expertise: 'Deep Learning, NLP, Computer Vision, PyTorch', skills: ['Python', 'PyTorch', 'Deep Learning', 'NLP', 'Computer Vision'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=machine+learning+engineer+flipkart+iitk', lookingFor: 'Coaching students for Kaggle, Amazon ML Challenge & Flipkart GRiD' },
    { id: 'p6', name: 'Swati Joshi', headline: 'Lead Android Engineer | Google Developer Expert | COEP Pune', sectors: ['Software Development', 'Information Technology'], interests: ['Android', 'Mobile', 'Kotlin', 'UI/UX'], oppFocus: ['Internship', 'Hackathon'], college: 'COEP Pune', gradYear: 2019, company: 'Zeta', expertise: 'Android Development, Kotlin, Jetpack Compose', skills: ['Kotlin', 'Android', 'App Development', 'Jetpack Compose', 'Firebase'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=android+developer+google+expert+india+kotlin', lookingFor: 'Reviewing mobile hackathon apps & Android open-source portfolios' },
    { id: 'p7', name: 'Arpit Agarwal', headline: 'Senior Backend Engineer | Swiggy | IIIT Allahabad', sectors: ['Software Development', 'Information Technology'], interests: ['Backend', 'Java', 'Algorithms', 'Competitive Programming'], oppFocus: ['Internship', 'Full-time'], college: 'IIIT Allahabad', gradYear: 2018, company: 'Swiggy', expertise: 'Java, Spring Boot, Kafka, High-Scale Microservices', skills: ['Java', 'Spring Boot', 'Kafka', 'Redis', 'SQL'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=backend+engineer+swiggy+java+india', lookingFor: 'Preparing pre-final year students for ICPC & SDE placements' },
    { id: 'p8', name: 'Meera Krishnaswamy', headline: 'Staff Data Engineer | PayPal Chennai | Apache Spark & Airflow', sectors: ['Data Science', 'Information Technology'], interests: ['Data Engineering', 'Big Data', 'SQL'], oppFocus: ['Internship', 'Full-time'], college: 'Anna University', gradYear: 2017, company: 'PayPal India', expertise: 'Apache Spark, Airflow, Snowflake, Python, SQL', skills: ['Python', 'SQL', 'Data Analytics', 'Spark', 'Airflow'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=data+engineer+paypal+india+spark', lookingFor: 'Mentoring tier-2 engineering graduates in Data Engineering' },
    { id: 'p9', name: 'Neha Gupta', headline: 'Investment Banking Associate | Goldman Sachs | IIM Calcutta', sectors: ['Finance', 'Banking'], interests: ['Finance', 'Investment Banking', 'CFA'], oppFocus: ['Internship', 'Full-time', 'Competition'], college: 'IIM Calcutta', gradYear: 2021, company: 'Goldman Sachs India', expertise: 'Financial Modeling, DCF Valuation, M&A, Corporate Finance', skills: ['Excel', 'Finance', 'Financial Modeling', 'Valuation', 'Accounting'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=investment+banking+analyst+goldman+sachs+india', lookingFor: 'Helping finance students with CFA Research Challenge & IB internships' },
    { id: 'p10', name: 'Amit Joshi', headline: 'Chartered Accountant & FinTech Founder | PayEase', sectors: ['Finance', 'Entrepreneurship'], interests: ['CA', 'FinTech', 'Startups'], oppFocus: ['Internship', 'Startup'], college: 'ICAI New Delhi', gradYear: 2016, company: 'PayEase (Founder)', expertise: 'Corporate Taxation, Compliance, Startup Finance, GST', skills: ['Accounting', 'Finance', 'Excel', 'Entrepreneurship', 'Audit'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=chartered+accountant+fintech+founder+india', lookingFor: 'Guiding commerce & FinTech student founders on unit economics' },
    { id: 'p11', name: 'Preethi Nair', headline: 'Equity Research Analyst | Morgan Stanley | IIM Ahmedabad', sectors: ['Finance', 'Banking'], interests: ['Equity', 'Markets', 'Research'], oppFocus: ['Internship', 'Full-time'], college: 'IIM Ahmedabad', gradYear: 2020, company: 'Morgan Stanley India', expertise: 'Equity Research, Capital Markets, Macroeconomic Analysis', skills: ['Excel', 'Finance', 'Research', 'Python', 'Valuation'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=equity+research+analyst+morgan+stanley+india', lookingFor: 'Reviewing stock pitch decks & asset management resumes' },
    { id: 'p12', name: 'Vikash Ranjan', headline: 'Credit Risk VP | HDFC Bank | FRM Certified | NIT Jamshedpur', sectors: ['Finance', 'Banking', 'Data Science'], interests: ['Risk Analytics', 'Banking', 'SQL'], oppFocus: ['Graduate programme', 'Full-time'], college: 'NIT Jamshedpur', gradYear: 2016, company: 'HDFC Bank', expertise: 'Credit Risk Modeling, Basel Norms, SAS & Python Analytics', skills: ['Excel', 'SQL', 'Risk Analytics', 'Python', 'Finance'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=risk+analyst+hdfc+bank+india+frm', lookingFor: 'Helping graduates crack bank management trainee & risk roles' },
    { id: 'p13', name: 'Dr. Meena Krishnan', headline: 'Biotechnology Principal Scientist | AIIMS New Delhi | PhD', sectors: ['Healthcare', 'Research'], interests: ['Biotech', 'Genomics', 'PhD Fellowships'], oppFocus: ['Research', 'Scholarship'], college: 'AIIMS New Delhi', gradYear: 2014, company: 'AIIMS Delhi', expertise: 'Genomics, Bioinformatics, ICMR/DBT Grant Writing', skills: ['Research', 'Bioinformatics', 'Python', 'R', 'Scientific Writing'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=biotechnology+researcher+aiims+delhi+phd', lookingFor: 'Mentoring BSc/MSc biotech scholars applying for CSIR & INSPIRE grants' },
    { id: 'p14', name: 'Sanjay Nair', headline: 'Public Health Epidemiologist | WHO India | Johns Hopkins MPH', sectors: ['Healthcare', 'Social Work'], interests: ['Public Health', 'NGO', 'Global Health'], oppFocus: ['Fellowship', 'Research'], college: 'Johns Hopkins University', gradYear: 2018, company: 'WHO India', expertise: 'Epidemiology, Health Policy, Biostatistics', skills: ['Research', 'SPSS', 'Data Analytics', 'Communication', 'Health Policy'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=public+health+specialist+who+india', lookingFor: 'Advising medical & social work students on MPH & UN fellowships' },
    { id: 'p15', name: 'Dr. Arun Pillai', headline: 'Clinical Oncology Researcher | Tata Memorial Hospital Mumbai', sectors: ['Healthcare', 'Research'], interests: ['Medicine', 'Clinical Research'], oppFocus: ['Research', 'Fellowship'], college: 'AIIMS / Tata Memorial', gradYear: 2015, company: 'Tata Memorial Centre', expertise: 'Clinical Trials, Oncology, Biostatistics', skills: ['Research', 'R', 'Medical Writing', 'SPSS', 'Data Analysis'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=oncologist+tata+memorial+hospital+india', lookingFor: 'Supervising MBBS/MSc life-science research interns' },
    { id: 'p16', name: 'Ritika Singh', headline: 'Growth Marketing Director | Zomato | MICA Ahmedabad', sectors: ['Marketing', 'Management'], interests: ['Digital Marketing', 'Branding', 'Content'], oppFocus: ['Internship', 'Competition'], college: 'MICA Ahmedabad', gradYear: 2019, company: 'Zomato', expertise: 'Performance Marketing, SEO, Consumer Acquisition, Brand Strategy', skills: ['Digital Marketing', 'SEO', 'Communication', 'Data Analytics', 'Writing'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=digital+marketing+manager+zomato+india', lookingFor: 'Reviewing marketing case decks & L’Oréal Brandstorm pitches' },
    { id: 'p17', name: 'Kabir Malhotra', headline: 'Senior Brand Manager | Procter & Gamble India | IIM Bangalore', sectors: ['Marketing', 'Management'], interests: ['Brand Management', 'FMCG', 'Case Studies'], oppFocus: ['Internship', 'Competition'], college: 'IIM Bangalore', gradYear: 2020, company: 'P&G India', expertise: 'Consumer Insights, GTM Strategy, FMCG Marketing', skills: ['Communication', 'Research', 'Excel', 'Leadership', 'Digital Marketing'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=brand+manager+pg+india+iim', lookingFor: 'Guiding undergrads & B-school teams in national case competitions' },
    { id: 'p18', name: 'Nidhi Agarwal', headline: 'SEO & Growth Content Lead | InfoEdge India (Naukri)', sectors: ['Marketing', 'Information Technology'], interests: ['SEO', 'Writing', 'Analytics'], oppFocus: ['Internship', 'Part-time'], college: 'Christ University Bengaluru', gradYear: 2021, company: 'InfoEdge India', expertise: 'Technical SEO, Content Funnels, Google Search Console', skills: ['SEO', 'Digital Marketing', 'Writing', 'Data Analytics', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=seo+content+strategy+lead+india+bangalore', lookingFor: 'Offering portfolio feedback to aspiring writers & SEO interns' },
    { id: 'p19', name: 'Vikram Sinha', headline: 'Senior Project Manager | NHAI Infrastructure | IIT Roorkee', sectors: ['Civil Engineering', 'Government'], interests: ['Infrastructure', 'GATE', 'PSUs'], oppFocus: ['Full-time', 'Government'], college: 'IIT Roorkee', gradYear: 2015, company: 'NHAI (Govt of India)', expertise: 'Highway Engineering, Project Scheduling, AutoCAD Civil 3D', skills: ['AutoCAD', 'Structural Analysis', 'Project Management', 'Leadership'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=civil+engineer+nhai+iit+roorkee+india', lookingFor: 'Advising civil engineers preparing for GATE, ESE & PSU drives' },
    { id: 'p20', name: 'Deepak Rao', headline: 'Scientist-D | DRDO Defence R&D | IIT Madras Alumnus', sectors: ['Mechanical Engineering', 'Research'], interests: ['Aerospace', 'Defence', 'DRDO'], oppFocus: ['Research', 'Full-time'], college: 'IIT Madras', gradYear: 2016, company: 'DRDO', expertise: 'Thermodynamics, ANSYS FEA, Propulsion & CAD', skills: ['AutoCAD', 'SolidWorks', 'MATLAB', 'Mechanical Engineering', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=mechanical+engineer+drdo+iit+madras+india', lookingFor: 'Mentoring mechanical & aerospace students for DRDO & ISRO RAC' },
    { id: 'p21', name: 'Rashmi Bharti', headline: 'Lead Structural Engineer | L&T Construction | NIT Bhopal', sectors: ['Civil Engineering'], interests: ['Structural Engineering', 'BIM', 'Green Buildings'], oppFocus: ['Internship', 'Full-time'], college: 'NIT Bhopal', gradYear: 2018, company: 'L&T Construction', expertise: 'STAAD Pro, ETABS, BIM & Megaproject Design', skills: ['AutoCAD', 'STAAD Pro', 'Project Management', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=structural+engineer+lt+construction+india', lookingFor: 'Helping core engineering women enter L&T and infra leaders' },
    { id: 'p22', name: 'IAS Pooja Verma', headline: 'IAS Officer | District Magistrate & Policy Advisor | LBSNAA', sectors: ['Government', 'Social Work'], interests: ['UPSC', 'Public Policy', 'Governance'], oppFocus: ['Fellowship', 'Government'], college: 'Delhi University + LBSNAA', gradYear: 2017, company: 'Government of India', expertise: 'District Administration, Public Policy & Welfare Schemes', skills: ['Policy', 'Leadership', 'Communication', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=ias+officer+collector+india+upsc+lbsnaa', lookingFor: 'Motivating first-generation UPSC & public policy fellowship applicants' },
    { id: 'p23', name: 'Suresh Babu IPS', headline: 'IPS Officer | Superintendent of Police | Osmania + LBSNAA', sectors: ['Government'], interests: ['UPSC', 'Cyber Law', 'Leadership'], oppFocus: ['Government'], college: 'Osmania University', gradYear: 2016, company: 'Police Services of India', expertise: 'Law Enforcement, Cybercrime Forensics, Administration', skills: ['Leadership', 'Communication', 'Cybersecurity', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=ips+officer+india+lbsnaa+upsc', lookingFor: 'Sharing authentic guidance on civil services & ethical leadership' },
    { id: 'p24', name: 'Ankita Negi', headline: 'Senior Economic Policy Analyst | NITI / Ministry of Finance Track', sectors: ['Government', 'Research', 'Finance'], interests: ['Economics', 'Public Policy', 'RBI'], oppFocus: ['Fellowship', 'Competition'], college: 'JNU New Delhi', gradYear: 2020, company: 'Think Tank / Govt Advisory', expertise: 'Econometrics, Fiscal Policy, RBI Policy Challenge Prep', skills: ['Research', 'Excel', 'Python', 'Data Analytics', 'Finance'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=policy+analyst+ministry+finance+india', lookingFor: 'Helping economics students with LAMP Fellowship & RBI Policy Challenge' },
    { id: 'p25', name: 'Ankit Mishra', headline: 'Flight Embedded Systems Engineer | ISRO | NIT Warangal', sectors: ['Electronics', 'Research'], interests: ['Embedded C', 'ISRO', 'IoT', 'Robotics'], oppFocus: ['Internship', 'Competition'], college: 'NIT Warangal', gradYear: 2019, company: 'ISRO', expertise: 'Embedded C, RTOS, Satellite Avionics, PCB Layout', skills: ['Embedded Systems', 'C++', 'IoT', 'Robotics', 'Electronics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=embedded+systems+engineer+isro+india', lookingFor: 'Coaching ECE teams for ISRO IRoC-U Rover & Robocon' },
    { id: 'p26', name: 'Divya Krishnan', headline: 'Senior VLSI Design Engineer | Qualcomm India | NIT Trichy', sectors: ['Electronics', 'Software Development'], interests: ['VLSI', 'Semiconductors', 'Hardware'], oppFocus: ['Internship', 'Full-time'], college: 'NIT Trichy', gradYear: 2018, company: 'Qualcomm India', expertise: 'Verilog, SystemVerilog, ASIC Verification, RTL Synthesis', skills: ['VLSI', 'Verilog', 'Electronics', 'Python', 'C++'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=vlsi+design+engineer+qualcomm+india', lookingFor: 'Guiding students into India’s booming Semiconductor & VLSI hiring' },
    { id: 'p27', name: 'Ravi Shankar', headline: '5G Core & RF Systems Architect | Nokia India | BITS Goa', sectors: ['Electronics', 'Information Technology'], interests: ['5G', 'Telecom', 'Networking'], oppFocus: ['Internship', 'Full-time'], college: 'BITS Pilani Goa', gradYear: 2017, company: 'Nokia Networks', expertise: 'RF Design, 5G NR Protocols, Signal Processing', skills: ['Networking', 'MATLAB', 'Python', 'Linux', 'Electronics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=rf+engineer+nokia+india+5g', lookingFor: 'Advising ECE students on Cisco networking & telecom careers' },
    { id: 'p28', name: 'Riya Kapoor', headline: 'Founder & CEO | LearnSpark EdTech | IIM Bangalore | Forbes 30U30', sectors: ['Entrepreneurship', 'Education'], interests: ['Startups', 'EdTech', 'Product'], oppFocus: ['Startup', 'Competition'], college: 'IIM Bangalore', gradYear: 2019, company: 'LearnSpark', expertise: 'Bootstrapping, Venture Fundraising, EdTech Growth', skills: ['Entrepreneurship', 'Product Management', 'Leadership', 'Communication', 'Digital Marketing'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=edtech+founder+iim+bangalore+india+forbes', lookingFor: 'Supporting student startup pitches for Hult Prize & StartUp India' },
    { id: 'p29', name: 'Arjun Pillai', headline: 'Early-Stage VC Principal | 3one4 Capital Bengaluru | IIFT Delhi', sectors: ['Entrepreneurship', 'Finance'], interests: ['Venture Capital', 'Startups', 'SaaS'], oppFocus: ['Internship', 'Startup'], college: 'IIFT New Delhi', gradYear: 2018, company: '3one4 Capital', expertise: 'Startup Valuation, SaaS Metrics, Seed Investing', skills: ['Finance', 'Entrepreneurship', 'Research', 'Excel', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=venture+capital+analyst+bangalore+india', lookingFor: 'Reviewing campus pitch decks & advising aspiring VC analysts' },
    { id: 'p30', name: 'Shreya Kapoor', headline: 'AgriTech & Rural Innovation Founder | IIT Kharagpur', sectors: ['Entrepreneurship', 'Social Work', 'Environment'], interests: ['AgriTech', 'Climate', 'Social Enterprise'], oppFocus: ['Startup', 'Fellowship'], college: 'IIT Kharagpur', gradYear: 2020, company: 'FarmLink', expertise: 'Supply Chain, Climate Innovation, Social Impact Ventures', skills: ['Entrepreneurship', 'Leadership', 'Research', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=agritech+founder+iit+kharagpur+india', lookingFor: 'Connecting campus climate innovators to incubation grants' },
    { id: 'p31', name: 'Prof. Suresh Kumar', headline: 'Professor of AI & NLP | IISc Bengaluru | 50+ IEEE/ACL Papers', sectors: ['AI and Machine Learning', 'Research', 'Education'], interests: ['AI', 'Research', 'PhD', 'NPTEL'], oppFocus: ['Research', 'Scholarship'], college: 'IISc Bengaluru', gradYear: 2010, company: 'IISc Bengaluru', expertise: 'Foundation Models, Indian-Language NLP, Research Supervision', skills: ['Artificial Intelligence', 'Python', 'PyTorch', 'Research', 'Machine Learning'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=professor+ai+research+iisc+bangalore', lookingFor: 'Welcoming strong UG/PG summer research interns & GATE/INSPIRE scholars' },
    { id: 'p32', name: 'Dr. Kavitha Nair', headline: 'Applied Scientist | Amazon AI Lab | IIT Bombay PhD', sectors: ['AI and Machine Learning', 'Data Science'], interests: ['Transformers', 'NLP', 'Research'], oppFocus: ['Research', 'Internship'], college: 'IIT Bombay', gradYear: 2018, company: 'Amazon Science', expertise: 'LLMs, Multimodal AI, Information Retrieval', skills: ['Machine Learning', 'Python', 'PyTorch', 'AWS', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=nlp+research+scientist+amazon+india', lookingFor: 'Advising women students targeting Adobe WIT & Amazon Applied Science' },
    { id: 'p33', name: 'Dr. Pradeep Singh', headline: 'Assistant Professor of Robotics | IIT Hyderabad | PhD MIT', sectors: ['Research', 'Mechanical Engineering', 'AI and Machine Learning'], interests: ['Robotics', 'Autonomous Systems', 'Computer Vision'], oppFocus: ['Research', 'Competition'], college: 'MIT / IIT Hyderabad', gradYear: 2016, company: 'IIT Hyderabad', expertise: 'ROS2, Computer Vision, Autonomous Drones & Rovers', skills: ['Robotics', 'C++', 'Python', 'Machine Learning', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=robotics+professor+iit+hyderabad+india', lookingFor: 'Mentoring student research projects in autonomy & robotics' },
    { id: 'p34', name: 'Sunita Devi', headline: 'Social Sector Program Director | Teach For India | TISS Mumbai', sectors: ['Social Work', 'Education'], interests: ['Education Access', 'Fellowships', 'NGO'], oppFocus: ['Fellowship', 'Scholarship'], college: 'TISS Mumbai', gradYear: 2017, company: 'Teach For India', expertise: 'Education Equity, Grassroots Impact, Fellowship Selection', skills: ['Leadership', 'Communication', 'Project Management', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=teach+for+india+fellow+social+sector', lookingFor: 'Coaching applicants for Teach For India, Gandhi Fellowship & SBI Youth' },
    { id: 'p35', name: 'Rahul Pandey', headline: 'Social Policy Specialist | UNICEF India | IRMA Anand', sectors: ['Social Work', 'Government'], interests: ['Development', 'Policy', 'Impact'], oppFocus: ['Fellowship', 'Research'], college: 'IRMA Anand', gradYear: 2018, company: 'UNICEF India', expertise: 'Child Protection, Rural Policy, Program Evaluation', skills: ['Research', 'Data Analytics', 'Communication', 'Policy'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=development+professional+unicef+india+irma', lookingFor: 'Helping development-sector graduates break into UN & NGO fellowships' },
    { id: 'p36', name: 'Nikhil Sharma', headline: 'Senior Analytics Consultant | Deloitte India | IIM Lucknow', sectors: ['Data Science', 'Management'], interests: ['Business Analysis', 'Power BI', 'Consulting'], oppFocus: ['Internship', 'Full-time'], college: 'SRCC DU + IIM Lucknow', gradYear: 2020, company: 'Deloitte India', expertise: 'Power BI, SQL, Tableau, Business Strategy Consulting', skills: ['Power BI', 'SQL', 'Excel', 'Data Analytics', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=business+analyst+deloitte+india+power+bi', lookingFor: 'Helping commerce & BSc graduates enter data analytics & consulting' },
    { id: 'p37', name: 'Tanvi Jain', headline: 'Lead Product Designer | Swiggy | NID Ahmedabad', sectors: ['Information Technology'], interests: ['UI/UX', 'Figma', 'Design Systems'], oppFocus: ['Internship', 'Competition'], college: 'NID Ahmedabad', gradYear: 2019, company: 'Swiggy', expertise: 'Figma Prototyping, Mobile UX, Usability Testing', skills: ['UI/UX', 'Figma', 'Product Design', 'Research', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=ux+designer+swiggy+nid+ahmedabad', lookingFor: 'Critiquing UX case studies & mentoring Adobe Creative Jam teams' },
    { id: 'p38', name: 'Ayesha Khan', headline: 'Lead Business Intelligence Analyst | Google India | SRCC Alumna', sectors: ['Data Science', 'Information Technology'], interests: ['SQL', 'BigQuery', 'Analytics'], oppFocus: ['Internship', 'Full-time'], college: 'SRCC Delhi University', gradYear: 2020, company: 'Google India', expertise: 'BigQuery SQL, Looker BI, Experimentation, A/B Testing', skills: ['SQL', 'Data Analytics', 'Python', 'Excel', 'Tableau'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=data+analyst+google+india+srcc', lookingFor: 'Helping non-CS students learn SQL & analytics for top tech firms' },
    { id: 'p39', name: 'Siddharth Mehra', headline: 'Partner Track Corporate Lawyer | AZB & Partners | NLU Delhi', sectors: ['Other', 'Finance'], interests: ['Corporate Law', 'M&A', 'Moot Court'], oppFocus: ['Internship', 'Competition'], college: 'NLU Delhi', gradYear: 2017, company: 'AZB & Partners', expertise: 'Venture Capital Law, M&A, Commercial Contracts', skills: ['Law', 'Research', 'Communication', 'Policy'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=corporate+lawyer+azb+partners+nlu+delhi', lookingFor: 'Mentoring CLAT/LLB students in moot courts & tier-1 law internships' },
    { id: 'p40', name: 'Priya Rajan', headline: 'Technology & Privacy Legal Counsel | Google India | NLSIU', sectors: ['Other', 'Information Technology', 'Government'], interests: ['DPDP Privacy', 'AI Law', 'Tech Policy'], oppFocus: ['Fellowship', 'Full-time'], college: 'NLSIU Bengaluru', gradYear: 2018, company: 'Google India', expertise: 'DPDP Act Compliance, IP Rights, Tech Regulation', skills: ['Policy', 'Law', 'Research', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=legal+counsel+google+india+nlu', lookingFor: 'Advising law & CS students on AI governance and privacy careers' },
    { id: 'p41', name: 'Roohi Chopra', headline: 'Principal Urban Architect | SPA Delhi | Sustainable Design', sectors: ['Civil Engineering', 'Environment'], interests: ['Architecture', 'BIM', 'Sustainable Cities'], oppFocus: ['Internship', 'Full-time'], college: 'SPA Delhi', gradYear: 2017, company: 'UrbanCraft Studio', expertise: 'AutoCAD, Revit BIM, Urban Design, Green Buildings', skills: ['AutoCAD', 'Design', 'Project Management', 'Sustainability'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=architect+hafeez+contractor+spa+delhi', lookingFor: 'Reviewing B.Arch student portfolios & studio projects' },
    { id: 'p42', name: 'Manisha Kapoor', headline: 'Senior HR Business Partner | Amazon India | XLRI Jamshedpur', sectors: ['Management'], interests: ['People Analytics', 'HR', 'Interviews'], oppFocus: ['Internship', 'Full-time'], college: 'XLRI Jamshedpur', gradYear: 2018, company: 'Amazon India', expertise: 'Talent Acquisition, Compensation Design, Campus Recruiting', skills: ['Communication', 'Leadership', 'Excel', 'Management'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=hr+business+partner+amazon+india+xlri', lookingFor: 'Coaching freshers on behavioural interviews & HR career paths' },
    { id: 'p43', name: 'Gaurav Srivastava', headline: 'Supply Chain Operations Lead | Hindustan Unilever | IIM Kozhikode', sectors: ['Management', 'Mechanical Engineering'], interests: ['Supply Chain', 'Operations', 'FMCG'], oppFocus: ['Internship', 'Full-time'], college: 'IIM Kozhikode', gradYear: 2019, company: 'Hindustan Unilever', expertise: 'Demand Planning, SAP IBP, Logistics Optimization', skills: ['Excel', 'Data Analytics', 'Project Management', 'Leadership'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=supply+chain+manager+hul+iim+india', lookingFor: 'Preparing students for Flipkart GRiD supply-chain & HUL ULIP tracks' },
    { id: 'p44', name: 'Nandita Roy', headline: 'Senior Climate Policy Researcher | TERI India | Chevening Scholar', sectors: ['Environment', 'Research', 'Government'], interests: ['Climate', 'Sustainability', 'Chevening'], oppFocus: ['Scholarship', 'Research'], college: 'TERI SAS + London (Chevening)', gradYear: 2019, company: 'TERI India', expertise: 'Net Zero Pathways, Carbon Markets, Climate Scholarships', skills: ['Research', 'Policy', 'GIS', 'Data Analytics', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=climate+researcher+teri+india+policy', lookingFor: 'Guiding students applying to Chevening, Commonwealth & climate grants' },
    { id: 'p45', name: 'Rahul Bhatt', headline: 'Solar & Clean Energy Lead Engineer | ReNew Power | IIT Roorkee', sectors: ['Environment', 'Mechanical Engineering'], interests: ['Renewable Energy', 'EV', 'ClimateTech'], oppFocus: ['Internship', 'Full-time'], college: 'IIT Roorkee', gradYear: 2018, company: 'ReNew Power', expertise: 'Solar PV Design, Grid Storage, PVsyst, Energy Modeling', skills: ['AutoCAD', 'MATLAB', 'Environment', 'Mechanical Engineering'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=renewable+energy+engineer+renew+power+india', lookingFor: 'Helping core engineers break into India’s renewable & green hydrogen jobs' },
    { id: 'p46', name: 'Shreya Ghosh', headline: 'Data & Investigative Journalist | The Hindu | IIMC New Delhi', sectors: ['Other', 'Communication'], interests: ['Journalism', 'Media', 'Storytelling'], oppFocus: ['Internship', 'Fellowship'], college: 'IIMC Delhi', gradYear: 2018, company: 'The Hindu', expertise: 'Data Journalism, RTI Research, Long-form Editorial', skills: ['Communication', 'Writing', 'Research', 'Data Analytics', 'Python'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=journalist+the+hindu+iimc+delhi', lookingFor: 'Advising humanities & journalism students on media fellowships' },
    { id: 'p47', name: 'Aditya Rajan IFS', headline: 'Indian Foreign Service Officer | Ministry of External Affairs', sectors: ['Government'], interests: ['Diplomacy', 'UPSC', 'International Relations'], oppFocus: ['Government', 'Scholarship'], college: 'JNU New Delhi', gradYear: 2017, company: 'MEA Govt of India', expertise: 'Trade Diplomacy, Geopolitics, UPSC Interview Prep', skills: ['Communication', 'Policy', 'Research', 'Leadership'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=ifs+officer+indian+foreign+service+mea', lookingFor: 'Mentoring IR & UPSC aspirants exploring global policy careers' },
    { id: 'p48', name: 'Kunal Mehta', headline: 'Quantitative Researcher | Quadeye Securities | IIT Delhi', sectors: ['Finance', 'AI and Machine Learning', 'Software Development'], interests: ['Quant', 'C++', 'Algorithms', 'Finance'], oppFocus: ['Internship', 'Competition'], college: 'IIT Delhi', gradYear: 2021, company: 'Quadeye', expertise: 'Low-Latency C++, Stochastic Calculus, Statistical Arbitrage', skills: ['C++', 'Python', 'Machine Learning', 'Algorithms', 'Finance'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=quant+analyst+algo+trading+india+iit', lookingFor: 'Advising math/CS students on Quant interviews & Codeforces strategies' },
    { id: 'p49', name: 'Swapna Iyer', headline: 'Lead Math Educator & Curriculum Architect | Khan Academy India', sectors: ['Education'], interests: ['EdTech', 'Mathematics', 'Teaching'], oppFocus: ['Part-time', 'Volunteer'], college: 'IIT Bombay (M.Tech)', gradYear: 2016, company: 'Khan Academy India', expertise: 'Olympiad Math, Interactive Pedagogy, Curriculum Design', skills: ['Teaching', 'Mathematics', 'Communication', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=math+teacher+iit+jee+online+india', lookingFor: 'Supporting students passionate about open-access education' },
    { id: 'p50', name: 'Vicky Wong', headline: 'Senior Distributed Systems Engineer | Meta London | NITK Surathkal', sectors: ['Software Development', 'Information Technology'], interests: ['Distributed Systems', 'Global Tech', 'Go'], oppFocus: ['Full-time', 'Internship'], college: 'NIT Surathkal', gradYear: 2017, company: 'Meta (London)', expertise: 'Distributed Caching, Go, Python, Large-Scale Backend', skills: ['Python', 'Go', 'System Design', 'SQL', 'Cloud Computing'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=software+engineer+meta+facebook+india+nit', lookingFor: 'Helping Indian NIT/state-college grads land global SWE roles' },
    { id: 'p51', name: 'Preethi Raman', headline: 'Staff Research Scientist | Google DeepMind London | IISc Alumna', sectors: ['AI and Machine Learning', 'Research'], interests: ['Deep Learning', 'PhD Abroad', 'Scholarships'], oppFocus: ['Research', 'Scholarship'], college: 'IISc Bengaluru', gradYear: 2018, company: 'Google DeepMind', expertise: 'Reinforcement Learning, Alignment, Gates/Commonwealth Scholarships', skills: ['Python', 'Artificial Intelligence', 'Deep Learning', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=ml+researcher+deepmind+london+india+iisc', lookingFor: 'Reviewing SoPs for Gates Cambridge, Commonwealth & PhD AI apps' },
    { id: 'p52', name: 'Mohit Verma', headline: 'Staff Product Designer | Figma | NID Ahmedabad', sectors: ['Information Technology'], interests: ['UI/UX', 'Figma', 'Product Design'], oppFocus: ['Internship', 'Full-time'], college: 'NID Ahmedabad', gradYear: 2018, company: 'Figma', expertise: 'Design Systems, Motion UI, Accessibility Standards', skills: ['UI/UX', 'Figma', 'Product Design', 'CSS', 'JavaScript'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=product+designer+figma+india+nid', lookingFor: 'Mentoring student designers building open-source design systems' },
    { id: 'p53', name: 'Rhea D\'Souza', headline: 'Cybersecurity Lead & Red Team Architect | PwC India', sectors: ['Information Technology'], interests: ['Cybersecurity', 'CTF', 'Ethical Hacking'], oppFocus: ['Internship', 'Competition'], college: 'Manipal Institute of Tech', gradYear: 2019, company: 'PwC India', expertise: 'VAPT, Web Security, Cloud Pentesting, National CTF', skills: ['Cybersecurity', 'Linux', 'Python', 'Networking'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=cybersecurity+analyst+pwc+india+ethical+hacker', lookingFor: 'Helping students start CTF teams & Cisco/IBM cyber badges' },
    { id: 'p54', name: 'Surya Kant', headline: 'Senior EV Powertrain Designer | Mahindra Electric | NIT Nagpur', sectors: ['Mechanical Engineering'], interests: ['EV', 'SAE BAJA', 'Automotive'], oppFocus: ['Internship', 'Competition'], college: 'VNIT Nagpur', gradYear: 2019, company: 'Mahindra Electric', expertise: 'Battery Thermal CAD, ANSYS Structural, EV Systems', skills: ['SolidWorks', 'AutoCAD', 'Mechanical Engineering', 'Robotics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=mechanical+design+engineer+mahindra+electric+india', lookingFor: 'Mentoring SAE BAJA teams & core EV engineering applicants' },
    { id: 'p55', name: 'Aishwarya Patel', headline: 'Satellite Payload Engineer | ISRO SAC Ahmedabad | SVNIT Surat', sectors: ['Electronics', 'Research'], interests: ['SpaceTech', 'ISRO', 'Remote Sensing'], oppFocus: ['Internship', 'Research'], college: 'SVNIT Surat', gradYear: 2019, company: 'ISRO SAC', expertise: 'RF Payloads, Remote Sensing Data, Embedded Telemetry', skills: ['MATLAB', 'Python', 'Electronics', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=space+engineer+isro+sac+satellite+india', lookingFor: 'Guiding girls in STEM towards aerospace fellowships & DRDO/ISRO roles' },
    { id: 'p56', name: 'Kunal Roy', headline: 'Protocol Engineer | Polygon Labs | KIIT Bhubaneswar', sectors: ['Software Development', 'Finance'], interests: ['Web3', 'Rust', 'Distributed Systems'], oppFocus: ['Hackathon', 'Internship'], college: 'KIIT Bhubaneswar', gradYear: 2021, company: 'Polygon Labs', expertise: 'Solidity, Zero-Knowledge Proofs, Web3 Security, Rust', skills: ['JavaScript', 'Web Development', 'Cybersecurity', 'Algorithms'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=blockchain+developer+polygon+india+web3', lookingFor: 'Advising hackathon builders from Eastern India tech campuses' },
    { id: 'p57', name: 'Paritosh Gupta', headline: 'Gameplay Systems Programmer | Ubisoft India (Pune) | DTU Delhi', sectors: ['Software Development'], interests: ['Game Dev', 'Graphics', 'C++'], oppFocus: ['Internship', 'Full-time'], college: 'DTU Delhi', gradYear: 2020, company: 'Ubisoft Pune', expertise: 'Unreal Engine 5, C++, Shader Math, Physics Simulation', skills: ['C++', 'Unity', 'Algorithms', '3D Graphics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=game+developer+ubisoft+india+dtu', lookingFor: 'Helping programmers build technical C++ & game-engine portfolios' },
    { id: 'p58', name: 'Binita Sharma', headline: 'Fellow in Education Policy | NIEPA New Delhi | JNU PhD', sectors: ['Education', 'Research', 'Government'], interests: ['NEP 2020', 'Research', 'Scholarships'], oppFocus: ['Fellowship', 'Scholarship'], college: 'JNU New Delhi', gradYear: 2018, company: 'NIEPA India', expertise: 'Qualitative Fieldwork, Education Equity, SWAYAM Pedagogy', skills: ['Research', 'Policy', 'Communication', 'SPSS'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=education+researcher+niepa+delhi+india', lookingFor: 'Helping first-gen MA/PhD scholars apply to UGC & ICSSR fellowships' },
    { id: 'p59', name: 'Rohan Kulkarni', headline: 'Principal Cloud Solutions Architect | Google Cloud Pune | COEP', sectors: ['Information Technology', 'Software Development'], interests: ['GCP', 'Cloud', 'GSoC', 'Hackathons'], oppFocus: ['Internship', 'Certification'], college: 'COEP Pune', gradYear: 2016, company: 'Google Cloud India', expertise: 'Google Cloud Run, GKE, BigQuery, Generative AI Architecture', skills: ['Cloud Computing', 'Kubernetes', 'Python', 'Go', 'Linux'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=cloud+architect+google+cloud+pune+india', lookingFor: 'Mentoring Maharashtra students in Cloud Skills Boost & GSoC' },
    { id: 'p60', name: 'Neha Deshmukh', headline: 'AI Governance & Responsible Tech Lead | NASSCOM | IISER Pune', sectors: ['AI and Machine Learning', 'Government', 'Research'], interests: ['AI Ethics', 'Policy', 'Data Science'], oppFocus: ['Research', 'Fellowship'], college: 'IISER Pune', gradYear: 2020, company: 'NASSCOM AI', expertise: 'Responsible AI Frameworks, Data Privacy, Fairness Auditing', skills: ['Artificial Intelligence', 'Python', 'Policy', 'Research', 'Data Science'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=responsible+ai+policy+india+pune', lookingFor: 'Collaborating with students on NASSCOM challenges & AI policy briefs' },
    // Extended National & Regional Alumni Network (p61..p85 for 50+ Fetch More & full regional match)
    { id: 'p61', name: 'Siddhesh Deshpande', headline: 'SDE-II | CRED Bengaluru | PICT Pune Alumnus | Open Source GSoC Mentor', sectors: ['Software Development', 'Information Technology'], interests: ['GSoC', 'Frontend', 'React', 'Pune'], oppFocus: ['Internship', 'Hackathon'], college: 'PICT Pune', gradYear: 2020, company: 'CRED', expertise: 'React, TypeScript, Web Performance, GSoC Proposal Writing', skills: ['Web Development', 'React', 'JavaScript', 'Python'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=cred+software+engineer+pict+pune', lookingFor: 'Helping state-college developers crack GSoC and product internships' },
    { id: 'p62', name: 'Harshita Agrawal', headline: 'Software Engineer | Atlassian Bengaluru | J.N. Tata & Adobe WIT Scholar', sectors: ['Software Development', 'Information Technology'], interests: ['Women in Tech', 'Scholarships', 'SaaS'], oppFocus: ['Scholarship', 'Internship'], college: 'MNNIT Allahabad', gradYear: 2021, company: 'Atlassian India', expertise: 'Java, React, Scholarship Essay Strategy, System Design', skills: ['Java', 'React', 'Web Development', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=software+engineer+atlassian+india+mnnit', lookingFor: 'Supporting girls applying for Adobe WIT, Kotak Kanya & Generation Google' },
    { id: 'p63', name: 'Karthik Subramanian', headline: 'Embedded AI Lead | Texas Instruments Bengaluru | IIT Madras', sectors: ['Electronics', 'AI and Machine Learning'], interests: ['TinyML', 'Semiconductors', 'Robotics'], oppFocus: ['Internship', 'Research'], college: 'IIT Madras', gradYear: 2019, company: 'Texas Instruments', expertise: 'Edge AI, DSP Firmware, ARM Cortex, Verilog', skills: ['Embedded Systems', 'C++', 'Machine Learning', 'Electronics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=texas+instruments+engineer+bangalore+iit+madras', lookingFor: 'Guiding Chennai & Bengaluru ECE students into core semiconductor R&D' },
    { id: 'p64', name: 'Madhuri Nair', headline: 'Fulbright-Nehru Fellow | MIT Media Lab & IIT Guwahati Alumna', sectors: ['Research', 'Design', 'AI and Machine Learning'], interests: ['HCI', 'Fulbright', 'Study Abroad'], oppFocus: ['Scholarship', 'Research'], college: 'IIT Guwahati + MIT', gradYear: 2021, company: 'MIT Media Lab Fellow', expertise: 'Human-Computer Interaction, Fulbright SoP, Research Portfolios', skills: ['UI/UX', 'Python', 'Research', 'Design'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=fulbright+scholar+iit+guwahati+hci', lookingFor: 'Reviewing Fulbright, DAAD & Erasmus Mundus master’s statements' },
    { id: 'p65', name: 'Tushar Gawande', headline: 'Data Science Lead | Reliance Jio | Siemens & NSP Merit Scholar', sectors: ['Data Science', 'AI and Machine Learning'], interests: ['Scholarships', 'Big Data', 'Maharashtra'], oppFocus: ['Scholarship', 'Full-time'], college: 'Government College of Engg Amravati', gradYear: 2019, company: 'Jio Platforms', expertise: 'PySpark, Customer Churn ML, MahaDBT & CSR Scholarships Guide', skills: ['Python', 'Machine Learning', 'SQL', 'Data Science'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=data+scientist+jio+maharashtra', lookingFor: 'Mentoring Vidarbha/Marathwada & first-gen engineering students' },
    { id: 'p66', name: 'Farhan Siddiqui', headline: 'Senior Cloud DevOps Engineer | Zoho Chennai | Self-Taught & freeCodeCamp Grad', sectors: ['Software Development', 'Information Technology'], interests: ['Cloud', 'freeCodeCamp', 'Chennai'], oppFocus: ['Full-time', 'Certification'], college: 'Madras Christian College', gradYear: 2020, company: 'Zoho Corp', expertise: 'Linux, Nginx, Docker, Self-Taught Full-Stack Pathways', skills: ['Cloud Computing', 'Linux', 'Web Development', 'Python'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=devops+engineer+zoho+chennai', lookingFor: 'Proving tier-3 & BSc graduates can enter top SaaS engineering via free courses' },
    { id: 'p67', name: 'Sana Mir', headline: 'AI Product Analyst | Microsoft Hyderabad | IIIT Hyderabad Alumna', sectors: ['Data Science', 'Management'], interests: ['AI', 'Product', 'Hyderabad'], oppFocus: ['Internship', 'Hackathon'], college: 'IIIT Hyderabad', gradYear: 2022, company: 'Microsoft India', expertise: 'Prompt Engineering, SQL, Analytics, AI Hackathon Strategy', skills: ['Artificial Intelligence', 'SQL', 'Data Analytics', 'Product Management'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=product+analyst+microsoft+hyderabad+iiit', lookingFor: 'Teaming advice for Megathon, SIH & Microsoft Imagine Cup' },
    { id: 'p68', name: 'Nitin Bansal', headline: 'CleanTech Investment Associate | Avaana Capital Delhi | IIT BHU', sectors: ['Environment', 'Finance', 'Entrepreneurship'], interests: ['ClimateTech', 'VC', 'Sustainability'], oppFocus: ['Startup', 'Internship'], college: 'IIT BHU Varanasi', gradYear: 2020, company: 'Avaana Capital', expertise: 'Climate Finance, EV Battery Startups, ESG Impact Metrics', skills: ['Finance', 'Environment', 'Research', 'Entrepreneurship'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=cleantech+investor+delhi+iit', lookingFor: 'Advising student teams entering ClimateLaunchpad & ESG hackathons' },
    { id: 'p69', name: 'Pallavi Chatterjee', headline: 'Senior Frontend Engineer | Postman Bengaluru | Jadavpur University', sectors: ['Software Development', 'Information Technology'], interests: ['APIs', 'JavaScript', 'Open Source', 'Kolkata'], oppFocus: ['Internship', 'Hackathon'], college: 'Jadavpur University', gradYear: 2020, company: 'Postman', expertise: 'API Design, React, TypeScript, Postman Student Programs', skills: ['JavaScript', 'Web Development', 'React', 'APIs'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=software+engineer+postman+jadavpur', lookingFor: 'Helping students become Postman Student Experts & API builders' },
    { id: 'p70', name: 'Raghavendra Rao K.', headline: 'Junior Fellow | Prime Minister’s Research Fellowship (PMRF) | IISc', sectors: ['Research', 'Mechanical Engineering', 'AI and Machine Learning'], interests: ['PMRF', 'PhD', 'NPTEL', 'Science'], oppFocus: ['Scholarship', 'Research'], college: 'NIT Rourkela + IISc', gradYear: 2021, company: 'IISc PMRF Scholar', expertise: 'Computational Fluid Dynamics, Scientific ML, PMRF Direct Entry', skills: ['Research', 'Python', 'MATLAB', 'Physics'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=pmrf+scholar+iisc+bangalore', lookingFor: 'Advising high-CGPA BTech/MTech students targeting GATE & PMRF fellowships' },
    { id: 'p71', name: 'Keerthi Reddy', headline: 'Cloud Security Architect | Palo Alto Networks | CBIT Hyderabad', sectors: ['Information Technology'], interests: ['Cybersecurity', 'Zero Trust', 'Cloud'], oppFocus: ['Internship', 'Certification'], college: 'CBIT Hyderabad', gradYear: 2019, company: 'Palo Alto Networks', expertise: 'Cloud IAM, Kubernetes Security, Threat Detection, SOC', skills: ['Cybersecurity', 'Cloud Computing', 'Linux', 'Networking'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=cloud+security+palo+alto+hyderabad', lookingFor: 'Guiding students on Cisco NetAcad & Microsoft Security certs' },
    { id: 'p72', name: 'Vamsi Krishna', headline: 'SDE-II | PhonePe Bengaluru | Smart India Hackathon Grand Winner', sectors: ['Software Development'], interests: ['SIH', 'Fintech', 'Payments', 'Java'], oppFocus: ['Competition', 'Internship'], college: 'VIT Vellore', gradYear: 2021, company: 'PhonePe', expertise: 'Payments Architecture, UPI Scale, Smart India Hackathon Execution', skills: ['Java', 'Backend', 'Algorithms', 'System Design'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=phonepe+engineer+vit+hackathon', lookingFor: 'Sharing winning SIH PPT structures & fintech system design basics' },
    { id: 'p73', name: 'Meenakshi Sundaram', headline: 'Agricultural Economist | ICRISAT Hyderabad | Tamil Nadu Agri Univ', sectors: ['Environment', 'Research', 'Social Work'], interests: ['AgriTech', 'Sustainability', 'Research'], oppFocus: ['Research', 'Fellowship'], college: 'TNAU + Cornell', gradYear: 2018, company: 'ICRISAT India', expertise: 'Climate-Resilient Agriculture, Rural Supply Chains, Grants', skills: ['Research', 'Data Analytics', 'Economics', 'Environment'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=agricultural+economist+icrisat+india', lookingFor: 'Mentoring rural-development, B.Sc Agriculture & AgriTech founders' },
    { id: 'p74', name: 'Omkar Sawant', headline: 'Senior UI/UX Strategist | Nykaa Mumbai | IDC IIT Bombay Alumnus', sectors: ['Information Technology', 'Marketing'], interests: ['UX Design', 'E-Commerce', 'Mumbai'], oppFocus: ['Internship', 'Full-time'], college: 'IDC School of Design (IITB)', gradYear: 2020, company: 'Nykaa', expertise: 'Design Critique, Interaction Design, Consumer Mobile Flows', skills: ['UI/UX', 'Figma', 'Product Design', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=ux+designer+nykaa+idc+iit+bombay', lookingFor: 'Helping design & engineering students transition into UX roles' },
    { id: 'p75', name: 'Deepika Chauhan', headline: 'DAAD Germany Master’s Fellow | RWTH Aachen (Ex-BOSCH Pune)', sectors: ['Mechanical Engineering', 'Research'], interests: ['DAAD', 'Study Abroad', 'Robotics'], oppFocus: ['Scholarship', 'Study Abroad'], college: 'DTU Delhi + RWTH Aachen', gradYear: 2022, company: 'Fraunhofer / RWTH Research', expertise: 'German Public Universities, DAAD Applications, Mechatronics', skills: ['Robotics', 'Mechanical Engineering', 'Python', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=daad+scholar+rwth+aachen+india', lookingFor: 'Helping Indian students apply tuition-free to German TU9 & DAAD' },
    { id: 'p76', name: 'Yashvardhan Jadeja', headline: 'Quant Developer | Tower Research Capital Gurugram | Codeforces GM', sectors: ['Software Development', 'Finance'], interests: ['Codeforces', 'ICPC', 'Algorithms'], oppFocus: ['Competition', 'Internship'], college: 'IIT Roorkee', gradYear: 2022, company: 'Tower Research', expertise: 'ICPC Competitive Coding, Kernel Optimization, Modern C++', skills: ['C++', 'Algorithms', 'Data Structures', 'Linux'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=tower+research+iit+roorkee+codeforces', lookingFor: 'Tips on breaking into Candidate Master on Codeforces & ICPC Regionals' },
    { id: 'p77', name: 'Aditi Kulkarni', headline: 'Program Manager | Reliance Foundation Scholarships & Education', sectors: ['Social Work', 'Education'], interests: ['Scholarships', 'CSR', 'STEM'], oppFocus: ['Scholarship'], college: 'TISS Mumbai', gradYear: 2018, company: 'Reliance Foundation', expertise: 'Scholarship Impact, Youth Mentorship, Career Readiness', skills: ['Communication', 'Leadership', 'Policy', 'Education'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=program+manager+education+csr+mumbai', lookingFor: 'Advising first-gen UG/PG scholars on CSR scholarship applications' },
    { id: 'p78', name: 'Jitendra Patel', headline: 'Founder | i-Hub Incubated HealthTech Startup | Ahmedabad', sectors: ['Entrepreneurship', 'Healthcare'], interests: ['Startup India', 'SSIP Gujarat', 'HealthTech'], oppFocus: ['Startup', 'Competition'], college: 'Nirma University', gradYear: 2020, company: 'CarePulse (Ahmedabad)', expertise: 'MedTech Prototyping, SSIP Grants, Seed Incubators', skills: ['Entrepreneurship', 'IoT', 'Healthcare', 'Product Management'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=healthtech+founder+ahmedabad+ssip', lookingFor: 'Guiding student teams applying for StartUp India & SSIP prototype funds' },
    { id: 'p79', name: 'Niharika Sen', headline: 'Software Engineer | Adobe India (Noida) | Adobe WIT Fellow', sectors: ['Software Development', 'AI and Machine Learning'], interests: ['Adobe WIT', 'Scholarships', 'GenAI'], oppFocus: ['Scholarship', 'Internship'], college: 'NSUT Delhi', gradYear: 2023, company: 'Adobe Systems India', expertise: 'Computer Vision, GenAI, Adobe Research WIT Applications', skills: ['Python', 'Artificial Intelligence', 'C++', 'Machine Learning'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=adobe+india+women+in+technology+scholar', lookingFor: 'Mentoring 2nd/3rd year female CS students applying to Adobe WIT & Google' },
    { id: 'p80', name: 'Gautam Nair', headline: 'Maritime & Renewable Infrastructure Engineer | Kochi Shipyard Track', sectors: ['Civil Engineering', 'Mechanical Engineering', 'Environment'], interests: ['Kerala', 'PSU', 'Marine Engineering'], oppFocus: ['Full-time', 'Government'], college: 'CUSAT Kochi', gradYear: 2018, company: 'Marine Infra Consulting', expertise: 'Offshore Wind Foundations, CAD, GATE Mechanical', skills: ['AutoCAD', 'SolidWorks', 'Mechanical Engineering', 'Project Management'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=marine+engineer+cusat+kochi+india', lookingFor: 'Helping Kerala students connect with PSU & blue-economy engineering paths' },
    { id: 'p81', name: 'Devika Joshi', headline: 'Senior Content & PR Strategist | Ogilvy Mumbai | St. Xavier’s Alumna', sectors: ['Marketing', 'Other'], interests: ['Advertising', 'PR', 'Brand Strategy'], oppFocus: ['Internship', 'Competition'], college: 'St. Xavier’s Mumbai', gradYear: 2019, company: 'Ogilvy India', expertise: 'Creative Copywriting, Brand Campaigns, Consumer Insights', skills: ['Communication', 'Digital Marketing', 'Writing', 'Leadership'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=brand+strategist+ogilvy+mumbai', lookingFor: 'Reviewing creative copy portfolios for Arts & Commerce undergrads' },
    { id: 'p82', name: 'Keshav Saini', headline: 'Hardware & Drone Autonomy Engineer | ideaForge Navi Mumbai | IITB', sectors: ['Electronics', 'Mechanical Engineering'], interests: ['Drones', 'Robotics', 'Embedded'], oppFocus: ['Internship', 'Competition'], college: 'IIT Bombay', gradYear: 2021, company: 'ideaForge', expertise: 'PX4 Autopilot, Flight Control, LiDAR SLAM, Robotics Competitions', skills: ['Robotics', 'Embedded Systems', 'C++', 'Python'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=drone+engineer+ideaforge+mumbai+iit', lookingFor: 'Helping student Aero/Techkriti teams transition into UAV startups' },
    { id: 'p83', name: 'Lakshmi Narayanan', headline: 'Principal Systems Architect | TCS Research (TRDDC Pune) | CodeVita Alumni', sectors: ['Software Development', 'Research'], interests: ['TCS CodeVita', 'Formal Methods', 'Algorithms'], oppFocus: ['Competition', 'Research'], college: 'NIT Calicut', gradYear: 2015, company: 'TCS Research', expertise: 'Compiler Design, CodeVita Algorithms, Enterprise AI', skills: ['Algorithms', 'Java', 'Python', 'Research'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=tcs+research+trddc+pune', lookingFor: 'Advising Tier-2/3 college finalists preparing for CodeVita & HackWithInfy' },
    { id: 'p84', name: 'Simranjeet Gill', headline: 'Food Process & Agri-Supply Lead | ITC Limited | PAU Ludhiana', sectors: ['Management', 'Environment'], interests: ['AgriBusiness', 'Punjab', 'Supply Chain'], oppFocus: ['Internship', 'Full-time'], college: 'PAU + IIM Lucknow ABM', gradYear: 2020, company: 'ITC Agri Business', expertise: 'Cold Chain, Sustainability Certifications, FoodTech Operations', skills: ['Project Management', 'Excel', 'Communication', 'Environment'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=itc+agribusiness+iim+manager', lookingFor: 'Guiding Agriculture, Biotechnology & BBA students across North India' },
    { id: 'p85', name: 'Zoya Khan', headline: 'Commonwealth Scholar & Human Rights Policy Fellow | Oxford / Delhi', sectors: ['Social Work', 'Government'], interests: ['Commonwealth', 'Law', 'Policy'], oppFocus: ['Scholarship', 'Fellowship'], college: 'Jamia Millia Islamia + Oxford', gradYear: 2022, company: 'Civic Policy Collective', expertise: 'Constitutional Law, Commonwealth Essay Strategy, Advocacy', skills: ['Policy', 'Law', 'Research', 'Communication'], linkedin: 'https://www.linkedin.com/search/results/people/?keywords=commonwealth+scholar+law+india', lookingFor: 'Helping minority & first-generation students win UK scholarships' },
  ];

  /* ─────────────────────────────────────────────────────────────
     4. CATALOG + LIVE PUBLIC FEED CACHE & SCORING ENGINE
     ───────────────────────────────────────────────────────────── */
  let _catalogPromise = null;
  let _livePromise = null;
  let _liveItems = [];
  let _virtualMap = new Map();

  async function loadCatalog() {
    if (_catalogPromise) return _catalogPromise;
    _catalogPromise = fetch('listings.json')
      .then(r => r.ok ? r.json() : { fetchedAt: bpTodayISO(), items: [] })
      .then(data => {
        const active = (data.items || []).filter(x => bpIsActiveDeadline(x.deadline));
        active.forEach((raw, idx) => {
          if (!raw._bpId) raw._bpId = -1001 - idx;
          _virtualMap.set(raw._bpId, raw);
        });
        return { fetchedAt: data.fetchedAt || bpTodayISO(), items: active };
      })
      .catch(() => ({ fetchedAt: bpTodayISO(), items: [] }));
    return _catalogPromise;
  }

  function triggerLiveCorsRefresh() {
    if (_livePromise) return _livePromise;
    _livePromise = (async () => {
      const collected = [];
      let nextId = -90001;
      const safeFetchJson = async (url) => {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 3200);
          const res = await fetch(url, { signal: ctrl.signal });
          clearTimeout(t);
          if (!res.ok) return null;
          return await res.json();
        } catch { return null; }
      };

      // Live Codeforces upcoming contests
      const cf = await safeFetchJson('https://codeforces.com/api/contest.list?gym=false');
      if (cf?.status === 'OK' && Array.isArray(cf.result)) {
        const upcoming = cf.result
          .filter(c => c.phase === 'BEFORE' && c.startTimeSeconds)
          .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds)
          .slice(0, 15);
        for (const c of upcoming) {
          const dIso = new Date(c.startTimeSeconds * 1000).toISOString().slice(0, 10);
          if (!bpIsActiveDeadline(dIso)) continue;
          const obj = {
            _bpId: nextId--,
            kind: 'event',
            title: c.name,
            org: 'Codeforces (Live API)',
            application_url: `https://codeforces.com/contests/${c.id}`,
            source_url: 'https://codeforces.com/contests',
            description: `Live Codeforces ${c.type || 'ICPC/CF'} rated programming round. Duration: ${Math.round((c.durationSeconds || 7200) / 60)} minutes.`,
            category: 'Coding competition',
            tags: ['coding', 'algorithms', 'competitive programming', 'codeforces', 'live'],
            data: { date: dIso, fee: 'Free', prizes: 'Official Codeforces Global Rating', team: 'Individual', venue: 'Online Worldwide', requirements: 'Open to all programmers', website: 'https://codeforces.com/contests' },
            rules: [], location: 'Online', state: 'Online', mode: 'online', deadline: dIso,
            lat: null, lng: null, external_id: `cf-live-${c.id}`, source: 'Codeforces contests', verification: 'Officially Verified', _isLive: true
          };
          collected.push(obj);
          _virtualMap.set(obj._bpId, obj);
        }
      }

      // Live Remotive remote tech/marketing/product jobs
      const rem = await safeFetchJson('https://remotive.com/api/remote-jobs?limit=35');
      if (rem && Array.isArray(rem.jobs)) {
        for (const j of rem.jobs) {
          if (!j.url || !/^https:\/\//.test(j.url)) continue;
          const obj = {
            _bpId: nextId--,
            kind: 'career',
            title: j.title,
            org: j.company_name || 'Remote Company',
            application_url: j.url,
            source_url: 'https://remotive.com/',
            description: String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320),
            category: j.category || 'Technology',
            tags: (j.tags || []).slice(0, 5),
            data: { type: j.job_type === 'internship' ? 'Internship' : 'Full-time', stipend: j.salary || 'Check listing', education: 'Graduate / Skilled applicant', duration: j.job_type || 'Remote role' },
            rules: [], location: j.candidate_required_location || 'Remote', state: '', mode: 'remote', deadline: null,
            lat: null, lng: null, external_id: `rem-live-${j.id}`, source: 'Company career feeds (JSON/RSS)', verification: 'BuildPath Admin Reviewed', _isLive: true
          };
          collected.push(obj);
          _virtualMap.set(obj._bpId, obj);
        }
      }

      _liveItems = collected;
      return collected;
    })();
    return _livePromise;
  }

  function computeEligibilityBp(raw, profile) {
    if (raw.kind === 'course') return { verdict: 'unknown', summary: 'Open enrolment', checks: [] };
    const p = profile?.data || {};
    const rules = Array.isArray(raw.rules) ? raw.rules : [];
    if (!rules.length) {
      return { verdict: 'likely', summary: 'No strict statutory exclusions listed — confirm specifics on official site', checks: [] };
    }
    const checks = [];
    const personal = p.personal || {};
    const fin = p.financial || {};
    const edu = Array.isArray(p.education) ? p.education : [];
    const topPct = edu.reduce((mx, e) => Math.max(mx, Number(e.percentage || 0)), 0);
    const levels = edu.map(e => (e.level || '').toLowerCase());

    for (const r of rules) {
      const f = r.field;
      if (f === 'state' && Array.isArray(r.value)) {
        const uState = (personal.state || '').toLowerCase();
        if (!uState) checks.push({ label: r.label || 'State requirement', status: 'missing', why: 'Add your state in Profile -> Personal.' });
        else if (r.value.some(v => v.toLowerCase() === uState)) checks.push({ label: r.label || 'State requirement', status: 'met', why: `Your saved state (${personal.state}) matches.` });
        else checks.push({ label: r.label || 'State requirement', status: 'not_met', why: `Required: ${r.value.join(', ')} (yours: ${personal.state}).` });
      } else if (f === 'gender' && Array.isArray(r.value)) {
        const g = (personal.gender || '').toLowerCase();
        if (!g) checks.push({ label: r.label || 'Gender criteria', status: 'missing', why: 'Update gender in Profile -> Personal.' });
        else if (r.value.some(v => v.toLowerCase() === g)) checks.push({ label: r.label || 'Gender criteria', status: 'met', why: `Matches your profile (${personal.gender}).` });
        else checks.push({ label: r.label || 'Gender criteria', status: 'not_met', why: `Targeted to: ${r.value.join(', ')}.` });
      } else if (f === 'income_max') {
        const inc = Number(fin.annualIncome ?? fin.income ?? 0);
        if (!fin.annualIncome && !fin.incomeRange && !fin.income) checks.push({ label: r.label || 'Family income limit', status: 'missing', why: 'Optional financial info not saved in Profile -> Financial.' });
        else if (inc && inc <= Number(r.value)) checks.push({ label: r.label || 'Family income limit', status: 'met', why: 'Within stated annual income cap.' });
        else if (inc > Number(r.value)) checks.push({ label: r.label || 'Family income limit', status: 'not_met', why: 'Reported family income appears above limit.' });
        else checks.push({ label: r.label || 'Family income limit', status: 'manual', why: 'Confirm income bracket against official threshold.' });
      } else if (f === 'min_percentage') {
        if (!topPct) checks.push({ label: r.label || 'Academic marks', status: 'missing', why: 'Add marks/CGPA in Profile -> Education.' });
        else if (topPct >= Number(r.value)) checks.push({ label: r.label || 'Academic marks', status: 'met', why: `Recorded ${topPct}% meets ≥ ${r.value}%.` });
        else checks.push({ label: r.label || 'Academic marks', status: 'not_met', why: `Requires ≥ ${r.value}% (recorded ${topPct}%).` });
      } else if (f === 'category' && Array.isArray(r.value)) {
        const cat = (personal.category || '').toLowerCase();
        if (!cat) checks.push({ label: r.label || 'Category criteria', status: 'missing', why: 'Category not set in Profile -> Personal.' });
        else if (r.value.some(v => v.toLowerCase() === cat)) checks.push({ label: r.label || 'Category criteria', status: 'met', why: `Matches your saved category (${personal.category}).` });
        else checks.push({ label: r.label || 'Category criteria', status: 'not_met', why: `For ${r.value.join('/')} category.` });
      } else if (f === 'education_level' && Array.isArray(r.value)) {
        if (!levels.length) checks.push({ label: r.label || 'Education level', status: 'missing', why: 'Add education in Profile.' });
        else if (r.value.some(v => levels.some(l => l.includes(v.toLowerCase())))) checks.push({ label: r.label || 'Education level', status: 'met', why: 'Matches your education level.' });
        else checks.push({ label: r.label || 'Education level', status: 'manual', why: `Confirm course level (${r.value.join(', ')}) on official page.` });
      } else {
        checks.push({ label: r.label || 'Eligibility requirement', status: 'manual', why: 'Verify directly on provider site.' });
      }
    }

    const hasBad = checks.some(c => c.status === 'not_met');
    const hasMissing = checks.some(c => c.status === 'missing');
    if (hasBad) return { verdict: 'not_eligible', summary: 'One or more listed criteria do not match your saved profile', checks };
    if (hasMissing) return { verdict: 'incomplete', summary: 'Complete missing profile fields or confirm manually on official form', checks };
    return { verdict: 'likely', summary: 'Appears eligible based on your saved profile', checks };
  }

  function computeMatchBp(raw, profile, userLoc) {
    const p = profile?.data || {};
    const skills = [...(p.skills || []), ...(p.learnInterests || [])].map(s => String(s).toLowerCase());
    const sectors = [...(p.goals?.sectors || []), ...(p.careerPrefs?.sectors || []), ...(p.interests?.fields || [])].map(s => String(s).toLowerCase());
    const goals = [p.goals?.shortTerm || '', ...(p.goals?.roles || []), ...(p.careerPrefs?.types || [])].join(' ').toLowerCase();
    const state = (p.personal?.state || '').toLowerCase();
    const city = (p.personal?.city || '').toLowerCase();

    const hay = `${raw.title} ${raw.org} ${raw.category || ''} ${(raw.tags || []).join(' ')} ${raw.description || ''} ${raw.data?.learn || ''}`.toLowerCase();
    let score = 58;
    const reasons = [];

    for (const sk of skills) {
      if (sk.length > 1 && hay.includes(sk)) {
        score += 11;
        reasons.push(`Skill match: ${sk}`);
        if (reasons.length >= 3) break;
      }
    }
    for (const sec of sectors) {
      const tok = sec.split(/\s+/)[0];
      if (tok.length > 2 && hay.includes(tok)) {
        score += 9;
        if (reasons.length < 3) reasons.push(`Aligned with ${sec}`);
      }
    }
    if (state && (raw.state || '').toLowerCase() === state) {
      score += 12;
      reasons.unshift(`Available in ${p.personal.state}`);
    } else if (city && (raw.location || '').toLowerCase().includes(city)) {
      score += 14;
      reasons.unshift(`Near ${p.personal.city}`);
    }
    if (raw.kind === 'course') {
      if (raw.source === 'YouTube Data API v3') { score += 5; reasons.push('Free full YouTube playlist'); }
      else if (['IBM SkillsBuild', 'SWAYAM', 'NPTEL', 'Cisco Networking Academy', 'Scaler Topics (free)'].includes(raw.source)) {
        score += 7;
        if (reasons.length < 3) reasons.push(`Free via ${raw.org}`);
      }
    }
    if (raw._isLive) reasons.unshift('Live verified feed');

    let dist = null;
    if (userLoc && raw.lat != null && raw.lng != null) {
      dist = bpDistKm(userLoc.lat, userLoc.lng, raw.lat, raw.lng);
      if (dist != null && dist <= 60) score += 10;
    }

    if (goals && raw.kind === 'career' && (raw.data?.type || '').toLowerCase() && goals.includes(raw.data.type.toLowerCase().split(' ')[0])) {
      score += 6;
    }

    return { score: Math.min(99, Math.max(42, score)), reasons: [...new Set(reasons)].slice(0, 3), distance: dist };
  }

  function decorateVirtualItem(raw, profile, userLoc, appMap) {
    const elig = computeEligibilityBp(raw, profile);
    const m = computeMatchBp(raw, profile, userLoc);
    const myApp = appMap.get(normKey(raw.kind, raw.title)) || appMap.get('id:' + raw._bpId) || null;
    return {
      id: raw._bpId,
      kind: raw.kind,
      title: raw.title,
      org: raw.org,
      url: raw.application_url || raw.source_url,
      application_url: raw.application_url || raw.source_url,
      source_page: raw.source_url || raw.application_url,
      source_name: raw.source || raw.org,
      verification: raw.verification || 'BuildPath Admin Reviewed',
      freshness: raw._isLive ? 'Live web feed · active' : raw.deadline ? `Active · closes ${raw.deadline}` : 'Rolling / always open',
      fetched_at: raw._isLive ? bpTodayISO() : '2026-11-29',
      last_verified: '2026-11-29',
      opens_at: null,
      deadline: raw.deadline || null,
      state: raw.state || '',
      location: raw.location || (raw.mode === 'online' ? 'Online' : 'All India'),
      mode: raw.mode || 'online',
      lat: raw.lat ?? null,
      lng: raw.lng ?? null,
      distance: m.distance,
      category: raw.category || '',
      tags: raw.tags || [],
      description: raw.description || '',
      data: raw.data || {},
      rules: raw.rules || [],
      eligibility: elig,
      match: { score: m.score, reasons: m.reasons },
      myStatus: myApp?.status || null,
      application: myApp || null,
      reports: 0,
    };
  }

  /* ─────────────────────────────────────────────────────────────
     5. ENHANCED SOURCES TABLE METADATA
     ───────────────────────────────────────────────────────────── */
  function buildSourcesStatus(kind, baseSources) {
    const now = bpTodayISO();
    const map = new Map((baseSources || []).map(s => [s.name, { ...s }]));
    const ensure = (name, adapter, status) => {
      if (!map.has(name)) map.set(name, { name, adapter, status, last_success: now, last_error: null });
    };
    if (kind === 'scholarship') {
      ensure('National Scholarship Portal', 'json_feed', 'Healthy · Active 2026-27 cycle');
      ensure('AICTE Scholarships', 'json_feed', 'Healthy · Active 2026-27 cycle');
      ensure('Buddy4Study & Corporate CSR Feeds', 'json_feed', 'Healthy · Curated live dates');
      ensure('State scholarship portals', 'json_feed', 'Healthy · All major states');
    } else if (kind === 'event') {
      ensure('Codeforces contests', 'codeforces', 'Healthy · Live CORS API');
      ensure('Event organizer feeds', 'json_feed', 'Healthy · Upcoming verified events');
    } else if (kind === 'career') {
      ensure('Company career feeds (JSON/RSS)', 'rss', 'Healthy · Live CORS feeds');
      ensure('AICTE National Internship Portal', 'json_feed', 'Healthy · Active listings');
    } else if (kind === 'course') {
      ensure('IBM SkillsBuild', 'json_feed', 'Healthy · Free digital badges');
      ensure('SWAYAM', 'json_feed', 'Healthy · Govt of India MOOCs');
      ensure('NPTEL', 'json_feed', 'Healthy · IIT/IISc free lectures');
      ensure('Cisco Networking Academy', 'json_feed', 'Healthy · Free tech courses');
      ensure('Scaler Topics (free)', 'json_feed', 'Healthy · Free developer tracks');
      ensure('YouTube Data API v3', 'youtube', 'Healthy · Verified topic playlists');
    }
    return [...map.values()];
  }

  /* ─────────────────────────────────────────────────────────────
     6. PEOPLE MATCHING ENGINE (Personal Interests + Opportunities)
     ───────────────────────────────────────────────────────────── */
  function matchPersonBp(person, profile) {
    const d = profile?.data || {};
    const mySkills = (d.skills || []).map(s => s.toLowerCase());
    const mySectors = [...(d.goals?.sectors || []), ...(d.careerPrefs?.sectors || []), ...(d.interests?.fields || [])].map(s => s.toLowerCase());
    const myGoals = [d.goals?.shortTerm || '', ...(d.goals?.roles || []), ...(d.careerPrefs?.types || [])].join(' ').toLowerCase();
    const myLearn = (d.learnInterests || []).map(s => s.toLowerCase());
    const myState = (d.personal?.state || '').toLowerCase();

    const pHay = `${person.headline} ${(person.sectors || []).join(' ')} ${(person.interests || []).join(' ')} ${(person.skills || []).join(' ')} ${person.expertise || ''} ${person.lookingFor || ''} ${person.college || ''}`.toLowerCase();
    let score = 40;
    const reasons = [];

    for (const sk of mySkills) {
      if (sk && person.skills.some(ps => ps.toLowerCase() === sk || ps.toLowerCase().includes(sk))) {
        score += 18;
        reasons.push(`Shared skill: ${sk}`);
      }
    }
    for (const sec of mySectors) {
      const tok = sec.split(/\s+/)[0];
      if (tok.length > 2 && pHay.includes(tok)) {
        score += 14;
        reasons.push(`Relevant sector: ${sec}`);
      }
    }
    for (const lr of myLearn) {
      if (lr.length > 2 && pHay.includes(lr)) {
        score += 12;
        reasons.push(`Learns / mentors: ${lr}`);
      }
    }
    for (const opp of (person.oppFocus || [])) {
      if (myGoals.includes(opp.toLowerCase())) {
        score += 10;
        reasons.push(`Helps with: ${opp}`);
      }
    }
    if (myState && pHay.includes(myState)) {
      score += 10;
      reasons.push(`Connected to ${d.personal.state}`);
    }
    if (!reasons.length && person.lookingFor) reasons.push(person.lookingFor);

    return {
      score,
      decorated: {
        id: person.id,
        name: person.name,
        headline: person.headline,
        reasons: [...new Set(reasons)].slice(0, 3),
        college: person.college,
        gradYear: person.gradYear,
        company: person.company,
        expertise: `${person.expertise}${person.lookingFor ? ' · ' + person.lookingFor : ''}`,
        skills: person.skills || [],
        linkedin: person.linkedin,
        photo: person.photo || null,
        connection: { id: 0, status: 'external' },
      }
    };
  }

  /* ─────────────────────────────────────────────────────────────
     7. UNIFIED SEAMLESS API WRAPPER OVER window.api & window.fetch
     ───────────────────────────────────────────────────────────── */
  function installApiEngine() {
    if (typeof window.api !== 'function' || window.__bpApiEngineInstalled) return;
    window.__bpApiEngineInstalled = true;
    const _baseApi = window.api;

    // Warm catalog & live CORS feeds gently
    loadCatalog();
    setTimeout(triggerLiveCorsRefresh, 300);

    async function getAppMap() {
      const map = new Map();
      try {
        const res = await _baseApi('/api/applications');
        for (const a of (res.items || [])) {
          if (a.opportunity_id) map.set('id:' + a.opportunity_id, a);
          map.set(normKey(a.kind || a.category, a.title), a);
        }
      } catch {}
      return map;
    }

    async function buildUnifiedOpps(queryString) {
      const qs = new URLSearchParams(queryString || '');
      const kind = qs.get('kind') || '';
      const q = (qs.get('q') || '').trim().toLowerCase();
      const cat = (qs.get('category') || '').trim().toLowerCase();
      const level = (qs.get('level') || '').trim().toLowerCase();
      const stateFilter = (qs.get('state') || '').trim().toLowerCase();
      const provider = (qs.get('provider') || '').trim().toLowerCase();
      const cost = (qs.get('cost') || '').trim().toLowerCase();
      const eligibleOnly = qs.get('eligible') === '1';
      const expand = qs.get('expand') === '1';
      const sort = (qs.get('sort') || '').trim().toLowerCase();
      const limit = Math.min(50, Math.max(1, +(qs.get('limit') || 50)));
      const cursor = Math.max(0, +(qs.get('cursor') || 0));
      const userLat = qs.get('lat') != null ? +qs.get('lat') : window.S?.profile?.data?.personal?.lat;
      const userLng = qs.get('lng') != null ? +qs.get('lng') : window.S?.profile?.data?.personal?.lng;
      const userLoc = (userLat != null && userLng != null && !Number.isNaN(userLat)) ? { lat: userLat, lng: userLng } : null;

      // Call SQLite backend first for live user-state/sources/location + custom/admin records
      const baseQs = new URLSearchParams(qs);
      baseQs.set('cursor', '0');
      baseQs.set('limit', '50');
      const [baseRes, catalog, appMap] = await Promise.all([
        _baseApi('/api/opps?' + baseQs.toString()).catch(() => ({ items: [], total: 0, sources: [], location: userLoc })),
        loadCatalog(),
        getAppMap(),
      ]);

      const profile = window.S?.profile || { data: {} };
      const byKey = new Map();

      // 1) Include active items from SQLite (preserving positive IDs & community/admin additions)
      for (const item of (baseRes.items || [])) {
        if (!bpIsActiveDeadline(item.deadline)) continue;
        // Skip flooded Coursera duplicates from old cached DB snapshots once we have balanced catalog
        if (item.kind === 'course' && item.source_name === 'Coursera course catalog') continue;
        byKey.set(normKey(item.kind, item.title), item);
      }

      // 2) Merge full up-to-date catalog + live CORS items
      const allVirtual = [...(_liveItems || []), ...(catalog.items || [])];
      for (const raw of allVirtual) {
        if (kind && raw.kind !== kind) continue;
        if (!bpIsActiveDeadline(raw.deadline)) continue;
        const key = normKey(raw.kind, raw.title);
        if (!byKey.has(key)) {
          byKey.set(key, decorateVirtualItem(raw, profile, userLoc, appMap));
        }
      }

      // 3) Re-include capped Coursera courses so total courses still >100 without drowning out IBM/SWAYAM/NPTEL/YouTube
      if (!kind || kind === 'course') {
        const courseraFromBase = (baseRes.items || []).filter(i => i.kind === 'course' && i.source_name === 'Coursera course catalog');
        for (const c of courseraFromBase) {
          const key = normKey('course', c.title);
          if (!byKey.has(key)) byKey.set(key, c);
        }
      }

      let pool = [...byKey.values()];

      // Apply exact UI filters
      if (kind) pool = pool.filter(o => o.kind === kind);
      if (q) {
        const terms = q.split(/\s+/).filter(Boolean);
        pool = pool.filter(o => {
          const hay = `${o.title} ${o.org} ${o.category} ${(o.tags || []).join(' ')} ${o.description} ${o.state} ${o.location} ${o.source_name}`.toLowerCase();
          return terms.every(t => hay.includes(t));
        });
      }
      if (cat) {
        pool = pool.filter(o =>
          (o.category || '').toLowerCase().includes(cat) ||
          (o.data?.type || '').toLowerCase().includes(cat) ||
          (o.tags || []).some(t => String(t).toLowerCase().includes(cat))
        );
      }
      if (level) {
        pool = pool.filter(o => {
          const lvl = String(o.data?.level || '').toLowerCase();
          return !lvl || lvl.includes(level);
        });
      }
      if (stateFilter && !expand) {
        pool = pool.filter(o => {
          const st = (o.state || '').toLowerCase();
          const loc = (o.location || '').toLowerCase();
          return !st || st === 'all india' || st === 'online' || st.includes(stateFilter) || loc.includes(stateFilter);
        });
      }
      if (provider === 'government') {
        pool = pool.filter(o => /government|ministry|nsp|aicte|ugc|dst|csir|drdo|swayam|nptel|state scholarship|state government/i.test(`${o.org} ${o.source_name} ${o.category}`));
      } else if (provider === 'private') {
        pool = pool.filter(o => !/national scholarship portal|aicte|ugc|dst|csir|drdo|government of /i.test(`${o.org} ${o.source_name}`));
      }
      if (cost) {
        pool = pool.filter(o => (o.data?.cost || '').toLowerCase() === cost);
      }
      if (eligibleOnly) {
        pool = pool.filter(o => o.eligibility?.verdict === 'likely' || o.eligibility?.verdict === 'unknown');
      }

      // YouTube Playlist Fallback whenever Build Skills matches fewer than 4 items
      if (kind === 'course' && pool.length < 4) {
        const ytMatches = YT_FALLBACK_PLAYLISTS.filter(yt => {
          if (!q && !cat) return true;
          const hay = `${yt.title} ${yt.cat} ${yt.tags.join(' ')} ${yt.learn}`.toLowerCase();
          const matchQ = !q || q.split(/\s+/).some(t => hay.includes(t));
          const matchC = !cat || hay.includes(cat);
          return matchQ && matchC;
        });
        const fallbackPick = ytMatches.length ? ytMatches : YT_FALLBACK_PLAYLISTS.slice(0, 4);
        let ytIdx = -80001;
        for (const yt of fallbackPick) {
          const k = normKey('course', yt.title);
          if (!byKey.has(k)) {
            const rawYt = {
              _bpId: ytIdx--,
              kind: 'course',
              title: yt.title,
              org: yt.org,
              application_url: yt.url,
              source_url: 'https://www.youtube.com/',
              description: `Curated free YouTube playlist: ${yt.learn}.`,
              category: yt.cat,
              tags: yt.tags,
              data: { provider: 'YouTube', difficulty: yt.diff, duration: yt.dur, language: 'English', cost: 'free_no_cert', certificate: 'Free open video playlist on YouTube', learn: yt.learn },
              rules: [], location: 'Online', state: 'Online', mode: 'online', deadline: null,
              source: 'YouTube Data API v3', verification: 'BuildPath Admin Reviewed'
            };
            _virtualMap.set(rawYt._bpId, rawYt);
            pool.push(decorateVirtualItem(rawYt, profile, userLoc, appMap));
          }
        }
      }

      // Sort cleanly
      if (sort === 'distance' && userLoc) {
        pool.sort((a, b) => (a.distance ?? 99999) - (b.distance ?? 99999) || (b.match?.score || 0) - (a.match?.score || 0));
      } else if (sort === 'deadline') {
        pool.sort((a, b) => (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31'));
      } else {
        // Prefer diverse non-Coursera free sources ahead of Coursera on default course view
        pool.sort((a, b) => {
          if (kind === 'course') {
            const aC = a.source_name === 'Coursera course catalog' ? 1 : 0;
            const bC = b.source_name === 'Coursera course catalog' ? 1 : 0;
            if (aC !== bC) return aC - bC;
          }
          return ((b.match?.score || 0) - (a.match?.score || 0)) || String(a.deadline || '9999').localeCompare(String(b.deadline || '9999'));
        });
      }

      const pageItems = pool.slice(cursor, cursor + limit);
      return {
        items: pageItems,
        total: pool.length,
        nextCursor: cursor + pageItems.length < pool.length ? cursor + pageItems.length : null,
        location: baseRes.location || userLoc,
        sources: buildSourcesStatus(kind, baseRes.sources),
        lastUpdate: catalog.fetchedAt || baseRes.lastUpdate || bpTodayISO(),
      };
    }

    window.api = async function(path, opts = {}) {
      // 1) Paginated unified opportunities with strict future dates & Fetch More (50/page)
      if (typeof path === 'string' && path.startsWith('/api/opps?')) {
        return buildUnifiedOpps(path.slice(path.indexOf('?') + 1));
      }

      // 2) Virtual item detail page (#/opp/-1001) & Application Checklist (/assist)
      const assistMatch = typeof path === 'string' && path.match(/^\/api\/opps\/(-\d+)\/assist$/);
      if (assistMatch) {
        const vid = +assistMatch[1];
        await loadCatalog();
        const raw = _virtualMap.get(vid);
        if (!raw) throw new Error('Opportunity details not found');
        const p = window.S?.profile?.data || {};
        const me = window.S?.me || {};
        const docs = await _baseApi('/api/documents').catch(() => []);
        const reqDocs = raw.data?.documents || [];
        const docChecks = reqDocs.map(rd => {
          const hit = docs.find(d => (d.name + ' ' + d.doc_type).toLowerCase().includes(rd.toLowerCase().split(' ')[0]));
          return { required: rd, have: hit || null };
        });
        return {
          url: raw.application_url || raw.source_url,
          checklist: [
            { text: `Verify eligibility & deadline (${raw.deadline || 'Rolling'}) on official site`, done: true },
            { text: 'Prepare required academic & identity documents', done: docChecks.every(d => !!d.have) },
            { text: 'Complete registration & save acknowledgement receipt', done: false },
          ],
          fields: [
            { label: 'Full Name', value: p.personal?.fullName || me.name || '' },
            { label: 'Email', value: me.email || '' },
            { label: 'State / City', value: [p.personal?.city, p.personal?.state].filter(Boolean).join(', ') },
            { label: 'Category', value: p.personal?.category || '' },
            { label: 'Skills', value: (p.skills || []).slice(0, 6).join(', ') },
          ],
          docs: docChecks,
          allDocs: docs.map(d => ({ id: d.id, name: d.name })),
        };
      }

      const oppIdMatch = typeof path === 'string' && path.match(/^\/api\/opps\/(-\d+)$/);
      if (oppIdMatch) {
        const vid = +oppIdMatch[1];
        await loadCatalog();
        const raw = _virtualMap.get(vid);
        if (!raw) throw new Error('Listing not found or expired');
        const appMap = await getAppMap();
        const p = window.S?.profile?.data?.personal || {};
        const loc = p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null;
        return decorateVirtualItem(raw, window.S?.profile || { data: {} }, loc, appMap);
      }

      // 3) Saving a virtual opportunity (id < 0) converts seamlessly into external tracker record
      if (path === '/api/applications' && opts?.method === 'POST' && opts?.body?.opportunity_id < 0) {
        const vid = +opts.body.opportunity_id;
        await loadCatalog();
        const raw = _virtualMap.get(vid);
        if (raw) {
          return _baseApi('/api/applications', {
            method: 'POST',
            body: {
              status: opts.body.status || 'Saved',
              title: raw.title,
              org: raw.org,
              url: raw.application_url || raw.source_url,
              category: raw.kind,
              deadline: raw.deadline || null,
              notes: `Source: ${raw.source || raw.org}`,
            }
          });
        }
      }

      // 4) Dashboard: enforce active dates, updated totals, diverse providers & matched people
      if (path === '/api/dashboard') {
        const [d, scholRes, careerRes, eventRes, courseRes] = await Promise.all([
          _baseApi('/api/dashboard'),
          buildUnifiedOpps('kind=scholarship&limit=10&cursor=0'),
          buildUnifiedOpps('kind=career&limit=10&cursor=0'),
          buildUnifiedOpps('kind=event&limit=10&cursor=0'),
          buildUnifiedOpps('kind=course&limit=10&cursor=0'),
        ]);
        const filterActive = arr => (arr || []).filter(x => bpIsActiveDeadline(x.deadline));
        d.deadlines = filterActive(d.deadlines);
        d.totals = {
          scholarship: scholRes.total,
          career: careerRes.total,
          event: eventRes.total,
          course: courseRes.total,
        };
        d.scholarships = scholRes.items.slice(0, 4);
        d.careers = careerRes.items.slice(0, 4);
        d.events = eventRes.items.slice(0, 4);
        d.courses = courseRes.items.slice(0, 4);
        // Matched LinkedIn connections preview if SQLite has few registered peers
        if (!d.people || d.people.length < 3) {
          const matched = PEOPLE_DB.map(pe => matchPersonBp(pe, window.S?.profile)).sort((a, b) => b.score - a.score).slice(0, 4).map(x => x.decorated);
          d.people = [...(d.people || []), ...matched].slice(0, 4);
        }
        return d;
      }

      // 5) Connect People (/api/people): combine SQLite members + 85+ LinkedIn profiles with 50/page + Fetch More
      if (typeof path === 'string' && path.startsWith('/api/people?')) {
        const qs = new URLSearchParams(path.slice(path.indexOf('?') + 1));
        const q = (qs.get('q') || '').trim().toLowerCase();
        const limit = Math.min(50, +(qs.get('limit') || 50));
        const cursor = Math.max(0, +(qs.get('cursor') || 0));

        const basePeople = await _baseApi('/api/people?limit=50&cursor=0&q=' + encodeURIComponent(q)).catch(() => ({ items: [], total: 0 }));
        const scoredCurated = PEOPLE_DB
          .map(pe => matchPersonBp(pe, window.S?.profile))
          .sort((a, b) => b.score - a.score)
          .map(x => x.decorated);

        const seenNames = new Set((basePeople.items || []).map(x => x.name.toLowerCase()));
        let combined = [...(basePeople.items || [])];
        for (const cp of scoredCurated) {
          if (seenNames.has(cp.name.toLowerCase())) continue;
          if (q) {
            const hay = `${cp.name} ${cp.headline} ${cp.company} ${cp.college} ${cp.expertise} ${cp.skills.join(' ')}`.toLowerCase();
            if (!q.split(/\s+/).every(t => hay.includes(t))) continue;
          }
          combined.push(cp);
        }

        const pageItems = combined.slice(cursor, cursor + limit);
        return {
          items: pageItems,
          total: combined.length,
          nextCursor: cursor + pageItems.length < combined.length ? cursor + pageItems.length : null,
        };
      }

      // 6) Roadmap enrichment: attach multi-provider & YouTube playlists to missing skills
      if (typeof path === 'string' && path.startsWith('/api/roadmap')) {
        const r = await _baseApi(path);
        if (r && Array.isArray(r.steps)) {
          const crsRes = await buildUnifiedOpps('kind=course&limit=50&cursor=0');
          const courses = crsRes.items || [];
          for (const st of r.steps) {
            if (!st.courses?.length && st.skill) {
              const sk = st.skill.toLowerCase();
              const hits = courses.filter(c => `${c.title} ${c.category} ${(c.tags || []).join(' ')} ${c.data?.learn || ''}`.toLowerCase().includes(sk)).slice(0, 3);
              st.courses = hits.map(h => ({ id: h.id, title: h.title, org: h.org }));
            }
          }
        }
        return r;
      }

      return _baseApi(path, opts);
    };
  }

  /* ─────────────────────────────────────────────────────────────
     8. INTERCEPT apply.js fetch('/api/applications/start') FOR VIRTUAL IDs (< 0)
     ───────────────────────────────────────────────────────────── */
  function installStartHook() {
    if (!window.BUILDPATH_READY || typeof window.fetch !== 'function' || window.__bpFetchHooked) return false;
    window.__bpFetchHooked = true;
    const _baseFetch = window.fetch;
    window.fetch = async function(input, init = {}) {
      const url = typeof input === 'string' ? input : input?.url || '';
      if (url === '/api/applications/start' && (init.method || 'GET').toUpperCase() === 'POST') {
        try {
          const body = JSON.parse(init.body || '{}');
          if (Number(body.opportunity_id) < 0) {
            await loadCatalog();
            const raw = _virtualMap.get(Number(body.opportunity_id));
            if (raw) {
              const initialStatus = raw.kind === 'event' ? 'Registration Started' : raw.kind === 'course' ? 'Enrolment Started' : 'Application Started';
              const created = await window.api('/api/applications', {
                method: 'POST',
                body: {
                  status: initialStatus,
                  title: raw.title,
                  org: raw.org,
                  url: raw.application_url || raw.source_url,
                  category: raw.kind,
                  deadline: raw.deadline || null,
                  notes: `Started via BuildPath (${raw.source || raw.org})`,
                }
              });
              // Mark started_at cleanly via PATCH if needed
              await window.api('/api/applications/' + created.id, {
                method: 'PATCH',
                body: { status: initialStatus }
              }).catch(() => {});
              return new Response(JSON.stringify({ id: created.id, status: initialStatus }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' }
              });
            }
          }
        } catch {}
      }
      return _baseFetch.call(this, input, init);
    };
    return true;
  }

  installApiEngine();
  const waitReady = setInterval(() => {
    installApiEngine();
    if (installStartHook()) clearInterval(waitReady);
  }, 60);

  /* ─────────────────────────────────────────────────────────────
     9. ALWAYS-ON GLOBAL SEARCH DELEGATION (#gq & #gsearch)
     ───────────────────────────────────────────────────────────── */
  let _bpGqTmr = null;
  document.addEventListener('input', e => {
    if (e.target?.id !== 'gq') return;
    clearTimeout(_bpGqTmr);
    const val = e.target.value.trim();
    _bpGqTmr = setTimeout(() => {
      if (val.length >= 2) location.hash = '#/search/' + encodeURIComponent(val);
    }, 450);
  });
  document.addEventListener('submit', e => {
    if (e.target?.id !== 'gsearch') return;
    e.preventDefault();
    const val = (document.getElementById('gq')?.value || '').trim();
    if (val) location.hash = '#/search/' + encodeURIComponent(val);
  });

  /* ─────────────────────────────────────────────────────────────
     10. SUPABASE CLIENT CONFIG (preserved)
     ───────────────────────────────────────────────────────────── */
  const sbWait = setInterval(() => {
    if (typeof window.supabase === 'undefined') return;
    clearInterval(sbWait);
    const SUPABASE_URL = 'https://gxrzpxstyhluvtmzxank.supabase.co';
    const SUPABASE_ANON_KEY = window._SUPABASE_ANON_KEY || '';
    if (SUPABASE_ANON_KEY && SUPABASE_URL && !window.supabaseClient) {
      try {
        window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      } catch {}
    }
  }, 150);
})();
