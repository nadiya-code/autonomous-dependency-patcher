class ValidationError extends Error {}

const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const YT = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[&?#].*)?$/;
const MEDIA = /^media:[a-f0-9]{24}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

const own = (obj, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(obj, key);

const f = {
  string: (label, max = 200, o = {}) => ({ type: "string", label, max, ...o }),
  text: (label, max = 2000, o = {}) => ({ type: "text", label, max, ...o }),
  url: (label, o = {}) => ({ type: "url", label, max: 500, ...o }),
  image: (label, o = {}) => ({ type: "image", label, ...o }),
  youtube: (label, o = {}) => ({ type: "youtube", label, ...o }),
  select: (label, options, o = {}) => ({ type: "select", label, options, ...o }),
  number: (label, min, max, o = {}) => ({ type: "number", label, min, max, ...o }),
  lines: (label, maxItems, itemMax, o = {}) => ({ type: "lines", label, maxItems, itemMax, ...o }),
  email: (label, o = {}) => ({ type: "email", label, max: 200, ...o }),
};

function cleanField(def, raw) {
  const empty =
    raw === undefined || raw === null ||
    (typeof raw === "string" && raw.trim() === "") ||
    (Array.isArray(raw) && raw.length === 0);
  if (empty) {
    if (def.required) throw new ValidationError(`${def.label} is required`);
    return def.type === "lines" ? [] : def.type === "number" ? undefined : "";
  }
  const tooLong = () => new ValidationError(`${def.label} must be at most ${def.max} characters`);
  switch (def.type) {
    case "string": {
      const s = String(raw).replace(CTRL, " ").replace(/\s+/g, " ").trim();
      if (s.length > def.max) throw tooLong();
      return s;
    }
    case "text": {
      const s = String(raw).replace(/\r\n?/g, "\n").replace(CTRL, "").trim();
      if (s.length > def.max) throw tooLong();
      return s;
    }
    case "email": {
      const s = String(raw).trim().toLowerCase();
      if (s.length > def.max || !EMAIL.test(s)) throw new ValidationError(`${def.label} must be a valid email`);
      return s;
    }
    case "url":
    case "image": {
      const s = String(raw).trim();
      if (def.type === "image" && MEDIA.test(s)) return s;
      let u;
      try { u = new URL(s); } catch { throw new ValidationError(`${def.label} must be a valid https link`); }
      if (u.protocol !== "https:" || s.length > 500) throw new ValidationError(`${def.label} must be a valid https link`);
      return u.toString();
    }
    case "youtube": {
      const m = YT.exec(String(raw).trim());
      if (!m) throw new ValidationError(`${def.label} must be a YouTube link`);
      return `https://www.youtube.com/watch?v=${m[1]}`;
    }
    case "select":
      if (!def.options.includes(raw)) throw new ValidationError(`${def.label} has an invalid value`);
      return raw;
    case "number": {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < def.min || n > def.max) {
        throw new ValidationError(`${def.label} must be between ${def.min} and ${def.max}`);
      }
      return Math.round(n);
    }
    case "lines": {
      const arr = Array.isArray(raw) ? raw : String(raw).split("\n");
      const out = arr.map((x) => String(x).replace(CTRL, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
      if (out.length > def.maxItems) throw new ValidationError(`${def.label}: at most ${def.maxItems} lines`);
      if (out.some((x) => x.length > def.itemMax)) throw new ValidationError(`${def.label}: each line at most ${def.itemMax} characters`);
      return out;
    }
    default:
      return "";
  }
}

const cleanData = (fields, input) => {
  const src = input && typeof input === "object" ? input : {};
  const out = {};
  for (const [k, def] of Object.entries(fields)) out[k] = cleanField(def, src[k]);
  return out;
};

const PERMS = ["content", "careers", "enquiries"];
const PERM_LABELS = {
  content: "Website content: pages, blog, services, FAQs, clients, testimonials, team",
  careers: "Careers: job openings and applications",
  enquiries: "Contact enquiries inbox",
};

const ENTRY_TYPES = {
  service: {
    label: "Services and products", perm: "content", titleField: "title",
    fields: {
      title: f.string("Title", 120, { required: true }),
      summary: f.text("Short summary", 300),
      details: f.text("Details", 4000),
      price: f.string("Price (for example $1,500 / month)", 80),
      features: f.lines("Features (one per line)", 12, 120),
      image: f.image("Image"),
    },
  },
  post: {
    label: "Blog posts", perm: "content", titleField: "title",
    fields: {
      title: f.string("Title", 150, { required: true }),
      category: f.string("Category", 60),
      author: f.string("Author", 80),
      excerpt: f.text("Excerpt", 300),
      body: f.text("Article body", 20000, { required: true }),
      image: f.image("Cover image"),
    },
  },
  job: {
    label: "Job openings and internships", perm: "careers", titleField: "title",
    fields: {
      title: f.string("Job title", 120, { required: true }),
      department: f.string("Department", 80),
      location: f.string("Location", 80),
      jobType: f.select("Type", ["Full-time", "Part-time", "Internship", "Contract"], { required: true }),
      description: f.text("Description", 4000, { required: true }),
      requirements: f.text("Requirements", 3000),
    },
  },
  client: {
    label: "Clients and partners", perm: "content", titleField: "name",
    fields: {
      name: f.string("Name", 120, { required: true }),
      kind: f.select("Relationship", ["Client", "Partner", "Alliance"], { required: true }),
      logo: f.image("Logo"),
      website: f.url("Website"),
      note: f.text("Short note", 300),
    },
  },
  testimonial: {
    label: "Testimonials and reviews", perm: "content", titleField: "author",
    fields: {
      author: f.string("Name", 100, { required: true }),
      role: f.string("Role", 100),
      company: f.string("Company", 100),
      quote: f.text("Feedback", 800, { required: true }),
      rating: f.number("Rating (1 to 5)", 1, 5),
      image: f.image("Photo"),
    },
  },
  faq: {
    label: "FAQs", perm: "content", titleField: "question",
    fields: {
      question: f.string("Question", 250, { required: true }),
      answer: f.text("Answer", 3000, { required: true }),
      category: f.string("Category", 80),
    },
  },
  team: {
    label: "Team members", perm: "content", titleField: "name",
    fields: {
      name: f.string("Name", 100, { required: true }),
      role: f.string("Role", 100),
      bio: f.text("Bio", 600),
      image: f.image("Photo"),
      linkedin: f.url("LinkedIn link"),
    },
  },
  milestone: {
    label: "Journey and achievements", perm: "content", titleField: "title",
    fields: {
      year: f.string("Year or date", 20),
      title: f.string("Title", 120, { required: true }),
      description: f.text("Description", 500),
    },
  },
};

const intro = (label, title, text) => ({
  label, perm: "content",
  fields: { introTitle: f.string("Heading", 100), introText: f.text("Introduction", 600) },
  defaults: { introTitle: title, introText: text },
});

const PRIVACY = [
  "## What we collect",
  "- Account details: your name, email address and a hashed password, or a Google account identifier if you sign in with Google.\n- GitHub connection: the GitHub App installation ID and the repositories you allow us to access. We do not store GitHub access tokens.\n- Scan and patch data: repository names, detected vulnerabilities and pull request details.\n- Contact and job application forms: the details you submit.",
  "## How we use it",
  "We use this data to run the service, show your dashboard, answer enquiries and review job applications.",
  "## Source code",
  "Repositories are downloaded temporarily to validate a patch and are deleted after the run. If you turn on AI-assisted migration, which is off by default, the failing log and the relevant source files are sent to an AI service to suggest fixes.",
  "## Cookies and storage",
  "We keep a login token in your browser's local storage. We do not use advertising cookies.",
  "## Your choices",
  "To access, correct or delete your data, contact us using the details on the Contact page.",
].join("\n\n");

const TERMS = [
  "## Using the service",
  "You may only connect repositories that you own or have permission to scan and patch. Do not misuse the service or try to disrupt it.",
  "## Pull requests and patches",
  "Patches are automated suggestions. You are responsible for reviewing every pull request before merging it. We do not merge anything for you.",
  "## Accounts",
  "Keep your login details secure. We may disable accounts that break these terms.",
  "## No warranty",
  "The service is provided as is, without warranties of any kind, to the extent permitted by law.",
  "## Changes",
  "We may update these terms. Continued use after an update means you accept the changes.",
].join("\n\n");

const PAGES = {
  site: {
    label: "Site settings: name, footer, social links", perm: "content",
    fields: {
      siteName: f.string("Site name", 60), tagline: f.string("Tagline", 120), footerText: f.text("Footer text", 300),
      linkedin: f.url("LinkedIn link"), github: f.url("GitHub link"), twitter: f.url("X (Twitter) link"),
    },
    defaults: {
      siteName: "DependencyGuard", tagline: "Autonomous dependency security",
      footerText: "Scan, patch and validate vulnerable dependencies, then review and merge. Nothing is merged automatically.",
    },
  },
  home: {
    label: "Home page", perm: "content",
    fields: {
      heroTitle: f.string("Hero heading", 140), heroSubtitle: f.text("Hero text", 400),
      primaryLabel: f.string("Main button label", 40), secondaryLabel: f.string("Second button label", 40),
      videoUrl: f.youtube("Intro video (YouTube link)"),
      usps: f.lines("Key strengths (one per line, format: Title | description)", 8, 200),
      visionTitle: f.string("Vision heading", 80), vision: f.text("Vision", 800),
    },
    defaults: {
      heroTitle: "Fix vulnerable dependencies before they become incidents",
      heroSubtitle: "DependencyGuard scans your repositories, validates every patch in a sandbox, and opens a clean pull request. You review and merge.",
      primaryLabel: "Start scanning", secondaryLabel: "See the product",
      usps: [
        "Validated before PR | Every patch is installed, tested and built in a sandbox first.",
        "Reviewable by design | Patches arrive as normal pull requests. Nothing is merged automatically.",
        "Least-privilege access | A GitHub App you install only on the repositories you choose.",
        "Monorepo aware | Every package.json in the repository is scanned and patched.",
      ],
      visionTitle: "Our vision",
      vision: "Security fixes should be boring: found automatically, proven safe, and ready for a human to approve.",
    },
  },
  about: {
    label: "About us", perm: "content",
    fields: {
      heading: f.string("Heading", 100), story: f.text("Company background", 4000),
      mission: f.text("Mission", 800), vision: f.text("Vision", 800),
      videoUrl: f.youtube("Video (YouTube link)"), image: f.image("Banner image"),
    },
    defaults: {
      heading: "About us",
      story: "We build tools that help engineering teams keep their dependencies secure without slowing down.",
      mission: "Make dependency security fixes fast, validated and easy to review.",
      vision: "A software ecosystem where known vulnerabilities do not stay open.",
    },
  },
  services: intro("Services page intro", "Services and products", "What DependencyGuard does for your engineering team."),
  blog: intro("Blog page intro", "Insights", "Articles, updates and news."),
  careers: intro("Careers page intro", "Careers", "Open roles and internships. Apply online."),
  clients: intro("Clients and partners page intro", "Clients and partners", "The teams and partners we work with."),
  testimonials: intro("Testimonials page intro", "What people say", "Feedback and success stories."),
  faqs: intro("FAQs page intro", "Frequently asked questions", "Answers to common questions."),
  contact: {
    label: "Contact page", perm: "content",
    fields: {
      introText: f.text("Introduction", 600), email: f.email("Contact email"), phone: f.string("Phone", 40),
      address: f.text("Business address", 300), hours: f.string("Support hours", 120), supportNote: f.text("Support note", 400),
    },
    defaults: { introText: "Questions, feedback or a partnership idea? Send us a message." },
  },
  privacy: {
    label: "Privacy policy", perm: "content",
    fields: { body: f.text("Policy text (use ## for headings and - for bullet lists)", 20000), updatedOn: f.string("Last updated", 40) },
    defaults: { body: PRIVACY, updatedOn: "" },
  },
  terms: {
    label: "Terms of service", perm: "content",
    fields: { body: f.text("Terms text (use ## for headings and - for bullet lists)", 20000), updatedOn: f.string("Last updated", 40) },
    defaults: { body: TERMS, updatedOn: "" },
  },
};

const mergeDefaults = (slug, stored) => ({ ...(PAGES[slug].defaults || {}), ...(stored || {}) });

module.exports = { ValidationError, f, own, cleanData, cleanField, PERMS, PERM_LABELS, ENTRY_TYPES, PAGES, mergeDefaults };
