/* global chrome */
const COOPHUNT_URL = "http://localhost:5173";

function extractHandshakeJob() {
  const text = (sel) => document.querySelector(sel)?.textContent?.trim() ?? "";
  const bodyText = document.body.innerText;

  function afterLabel(label) {
    const re = new RegExp(label + "[:\\s]+([^\\n]{1,120})", "i");
    return bodyText.match(re)?.[1]?.trim() ?? "";
  }

  // Role — h1 is reliable on Handshake
  const role = (
    text("h1") ||
    text('[class*="job-title" i]') ||
    text('[data-hook*="job-title"]') ||
    document.title.split(/\s+(?:at|@)\s+/i)[0].replace(/\s*[|-].*$/, "").trim()
  );

  // Company — try data-hook first (Handshake's modern markup), then class patterns, then title
  const companyEl =
    document.querySelector('[data-hook*="employer-name"]') ||
    document.querySelector('[data-hook*="company-name"]') ||
    document.querySelector('[class*="employer-name" i]') ||
    document.querySelector('[class*="EmployerName"]') ||
    document.querySelector('[class*="company-name" i]') ||
    document.querySelector('[class*="CompanyName"]') ||
    // Handshake often has employer as a link near the job title
    document.querySelector('h1 ~ * a[href*="/employers/"]') ||
    document.querySelector('h1 + * a') ||
    document.querySelector('h1 ~ * a');

  const company = (
    companyEl?.textContent?.trim() ||
    document.title.match(/\s+(?:at|@)\s+(.+?)\s*[|-]/i)?.[1]?.trim() ||
    afterLabel("Employer") ||
    afterLabel("Company") ||
    ""
  );

  // Company logo — look for an <img> near the company element, or an employer logo container
  // Also handle lazy-loaded images (data-src / data-lazy-src)
  const logoEl =
    document.querySelector('[data-hook*="employer-logo"] img') ||
    document.querySelector('[class*="employer-logo" i] img') ||
    document.querySelector('[class*="company-logo" i] img') ||
    document.querySelector('[class*="CompanyLogo"] img') ||
    companyEl?.closest("section, [class*='header' i], [class*='Header']")?.querySelector("img") ||
    companyEl?.parentElement?.parentElement?.querySelector("img");

  const logoUrl = logoEl
    ? (logoEl.src && !logoEl.src.startsWith("data:") ? logoEl.src :
       logoEl.dataset.src || logoEl.dataset.lazySrc || logoEl.getAttribute("data-lazy-src") || logoEl.getAttribute("data-original") || "")
    : "";

  // Location
  const location = (
    afterLabel("Location") ||
    afterLabel("Job Location") ||
    afterLabel("Work Location") ||
    text('[data-hook*="location"]') ||
    text('[class*="location" i]') ||
    bodyText.match(/\b(Remote|Hybrid|[A-Z][a-z][\w\s]+,\s*[A-Z]{2})\b/)?.[1] ||
    ""
  );

  // Job type
  const jobType = (
    afterLabel("Job Type") ||
    afterLabel("Employment Type") ||
    afterLabel("Position Type") ||
    afterLabel("Work Type") ||
    text('[data-hook*="job-type"]') ||
    bodyText.match(/\b(Full[- ]time|Part[- ]time|Co[-\s]?op|Internship|Contract|Temporary)\b/i)?.[1] ||
    ""
  );

  // Application deadline
  const deadline = (
    afterLabel("Application Deadline") ||
    afterLabel("Deadline") ||
    afterLabel("Apply by") ||
    afterLabel("Applications close") ||
    text('[data-hook*="deadline"]')
  );

  // Work term — try label first, then date-range patterns
  const timeline = (
    afterLabel("Work Term") ||
    afterLabel("Timeline") ||
    afterLabel("Employment Period") ||
    afterLabel("Co-op Term") ||
    afterLabel("Internship Period") ||
    afterLabel("Internship Term") ||
    afterLabel("Duration") ||
    afterLabel("Term") ||
    afterLabel("Work Period") ||
    afterLabel("Employment Term") ||
    afterLabel("Position Duration") ||
    afterLabel("Start Date") ||
    // "Jan 2026 - Apr 2026" or "January 2026 – April 2026"
    bodyText.match(/\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})\s*[-–—]\s*((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})/i)?.[0] ||
    // "05/2026 - 08/2026"
    bodyText.match(/\b(\d{1,2}\/\d{4})\s*[-–—]\s*(\d{1,2}\/\d{4})\b/)?.[0] ||
    // "Spring 2026" / "Summer 2026"
    bodyText.match(/\b(Spring|Summer|Fall|Winter)\s+\d{4}\b/i)?.[0] ||
    ""
  );

  // Find section headings first — used by description truncation, requirements, and skills
  const headings = [...document.querySelectorAll("h2, h3, h4, strong, b, [class*='heading' i], [class*='title' i]")];
  const reqHeading = headings.find((h) =>
    /qualifications?|requirements?|what you('ll| will) (need|bring)|must have|preferred|about you|what we('re| are) looking for|who you are|the role requires/i.test(h.textContent)
  );

  // Description — prefer a dedicated description container, fall back to largest paragraph block
  const descContainer =
    document.querySelector('[data-hook*="description"]') ||
    document.querySelector('[class*="job-description" i]') ||
    document.querySelector('[class*="JobDescription"]') ||
    document.querySelector('[class*="posting-description" i]') ||
    document.querySelector('[class*="description-body" i]') ||
    document.querySelector('main') ||
    document.querySelector('article') ||
    document.querySelector('[role="main"]') ||
    document.querySelector('[class*="content" i]');
  const descCandidates = [...document.querySelectorAll("p, [class*='description' i], [class*='about' i], [data-hook*='description']")]
    .map((el) => el.textContent.trim())
    .filter((t) => t.length > 80);
  let rawDesc = descContainer?.innerText?.trim() || descCandidates.sort((a, b) => b.length - a.length)[0] || "";
  // Truncate before the requirements section so description doesn't include requirement bullets
  if (reqHeading && rawDesc) {
    const marker = reqHeading.textContent.trim();
    const idx = rawDesc.indexOf(marker);
    if (idx > 80) rawDesc = rawDesc.slice(0, idx).trimEnd();
  }
  const description = rawDesc.slice(0, 3000);

  // Requirements — reqHeading already found above
  let requirements = [];

  if (reqHeading) {
    let sibling = reqHeading.nextElementSibling;
    const collected = [];
    const isNewHeading = (el) => /^H[1-4]$/.test(el.tagName) || (el.tagName === "STRONG" && el.textContent.trim().length < 60);
    for (let i = 0; i < 8 && sibling; i++) {
      if (isNewHeading(sibling) && i > 0) break;
      if (sibling.tagName === "UL" || sibling.tagName === "OL") {
        collected.push(...[...sibling.querySelectorAll("li")]
          .map((li) => li.textContent.trim())
          .filter((s) => s.length > 5 && s.length < 300));
      } else {
        // Handshake often wraps lists inside a div
        for (const list of sibling.querySelectorAll("ul, ol")) {
          collected.push(...[...list.querySelectorAll("li")]
            .map((li) => li.textContent.trim())
            .filter((s) => s.length > 5 && s.length < 300));
        }
      }
      sibling = sibling.nextElementSibling;
    }
    requirements = [...new Set(collected)].slice(0, 18);
  }

  // Fallback: if section-based extraction failed, try all list items in the lower half of the page
  if (requirements.length === 0) {
    const allLis = [...document.querySelectorAll("li")]
      .map((li) => li.textContent.trim())
      .filter((s) => s.length > 15 && s.length < 300);
    requirements = allLis
      .filter((s) => /\b(experience|degree|knowledge|proficient|familiar|ability|must|required|preferred|plus|bonus|understanding|background)\b/i.test(s))
      .slice(0, 15);
    if (requirements.length === 0) {
      requirements = allLis.slice(-15);
    }
  }

  // Skills — badge/tag elements first (broad selector net for Handshake's CSS modules), then heading fallback
  const skillEls = [
    ...document.querySelectorAll(
      '[class*="skill" i], [class*="tag" i], [class*="badge" i], [class*="chip" i], [class*="pill" i], ' +
      '[class*="Pill"], [class*="Label"], [class*="keyword" i], ' +
      '[data-hook*="skill"], [data-hook*="label"], [data-hook*="tag"]'
    ),
  ];
  const skills = [...new Set(
    skillEls.map((el) => el.textContent.trim()).filter((s) => s.length > 1 && s.length < 50)
  )];

  // Heading-based fallback — run regardless so we supplement badge results
  const skillsHeading = headings.find((h) =>
    /^(required\s+)?skills?$|technical\s+skills?|key\s+skills?|tools?\s+(and|&)\s+(tech|technologies?)|preferred\s+skills?|technologies?|tech\s+stack/i.test(h.textContent.trim())
  );
  if (skillsHeading) {
    let sib = skillsHeading.nextElementSibling;
    const isNewHeading = (el) => /^H[1-4]$/.test(el.tagName) || (el.tagName === "STRONG" && el.textContent.trim().length < 60);
    for (let i = 0; i < 5 && sib; i++) {
      if (isNewHeading(sib) && i > 0) break;
      // Collect from list items
      for (const li of sib.querySelectorAll("li")) {
        const t = li.textContent.trim();
        if (t.length > 1 && t.length < 60) skills.push(t);
      }
      // Also collect leaf-node spans/divs (Handshake sometimes renders skills as bare spans)
      for (const el of sib.querySelectorAll("span, div")) {
        if (el.children.length === 0) {
          const t = el.textContent.trim();
          if (t.length > 1 && t.length < 50) skills.push(t);
        }
      }
      sib = sib.nextElementSibling;
    }
  }

  const uniqueSkills = [...new Set(skills)].slice(0, 25);

  // Hiring team — look for "Hiring team" section with names + profile links
  const hiringTeam = [];
  const allHeadings = [...document.querySelectorAll("h1,h2,h3,h4,h5,strong,b,[class*='heading' i],[class*='label' i]")];
  const hiringHeading = allHeadings.find((h) => /hiring team|meet the team|your recruiter|hiring manager/i.test(h.textContent));

  if (hiringHeading) {
    const section =
      hiringHeading.closest("section,[class*='card' i],[class*='panel' i],[class*='sidebar' i]") ||
      hiringHeading.parentElement;
    const searchRoot = section || hiringHeading;
    const links = [
      ...searchRoot.querySelectorAll("a"),
      ...(hiringHeading.nextElementSibling?.querySelectorAll("a") || []),
    ];
    for (const a of links) {
      const name = a.querySelector("[class*='name' i]")?.textContent?.trim() || a.textContent.trim().replace(/\s+/g, " ");
      const profileUrl = a.href;
      if (name.length > 1 && name.length < 80 && (profileUrl.includes("linkedin.com") || profileUrl.includes("/users/"))) {
        hiringTeam.push({ name, profileUrl });
      }
    }
  }

  // Fallback: any LinkedIn /in/ links on the page (capped at 3)
  if (hiringTeam.length === 0) {
    for (const a of document.querySelectorAll('a[href*="linkedin.com/in/"]')) {
      const name = a.textContent.trim().replace(/\s+/g, " ");
      if (name.length > 1 && name.length < 80) hiringTeam.push({ name, profileUrl: a.href });
      if (hiringTeam.length >= 3) break;
    }
  }

  // Deduplicate by URL
  const seen = new Set();
  const uniqueHiringTeam = hiringTeam.filter(({ profileUrl }) => seen.has(profileUrl) ? false : seen.add(profileUrl));

  return {
    role: role.replace(/\s+/g, " ").trim(),
    company: company.replace(/\s+/g, " ").trim(),
    logoUrl,
    location: location.replace(/\s+/g, " ").trim(),
    jobType: jobType.replace(/\s+/g, " ").trim(),
    deadline: deadline.replace(/\s+/g, " ").trim(),
    timeline: timeline.replace(/\s+/g, " ").trim(),
    // Preserve newlines in description — collapse only horizontal whitespace
    description: description.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(),
    requirements,
    skills: uniqueSkills,
    hiringTeam: uniqueHiringTeam.slice(0, 3),
    url: window.location.href,
  };
}

function quickPreview() {
  const title =
    document.querySelector("h1")?.textContent?.trim() ||
    document.title.split(/\s+(?:at|@)\s+/i)[0].replace(/\s*[|-].*$/, "").trim();

  const companyEl =
    document.querySelector('[data-hook*="employer-name"]') ||
    document.querySelector('[data-hook*="company-name"]') ||
    document.querySelector('[class*="employer-name" i]') ||
    document.querySelector('[class*="company-name" i]') ||
    document.querySelector('h1 ~ * a[href*="/employers/"]');

  const company =
    companyEl?.textContent?.trim() ||
    document.title.match(/\s+(?:at|@)\s+(.+?)\s*[|-]/i)?.[1]?.trim() ||
    "";

  return { title, company };
}

async function init() {
  const statusEl = document.getElementById("status");
  const addBtn = document.getElementById("add-btn");
  const previewEl = document.getElementById("job-preview");
  const titleEl = document.getElementById("job-title");
  const companyEl = document.getElementById("job-company");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isHandshakeJob = /^https:\/\/(?:app|uc)\.joinhandshake\.com\//.test(tab.url) && /\/\d{5,}/.test(tab.url);

  if (!isHandshakeJob) {
    statusEl.textContent = "Navigate to a Handshake job page to add it to CoopHunt.";
    return;
  }

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: quickPreview,
    });
    if (result.title) {
      titleEl.textContent = result.title;
      companyEl.textContent = result.company || "Handshake";
      previewEl.style.display = "block";
    }
  } catch { /* preview is optional, ignore failures */ }

  statusEl.textContent = "Ready to add this job.";
  statusEl.classList.add("ready");
  addBtn.disabled = false;

  addBtn.addEventListener("click", async () => {
    addBtn.disabled = true;
    addBtn.innerHTML = '<span class="spinner"></span> Extracting…';
    statusEl.textContent = "Reading job details…";
    statusEl.className = "status";

    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractHandshakeJob,
      });

      const encoded = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(result)))));
      await chrome.tabs.create({ url: `${COOPHUNT_URL}/?addJob=${encoded}` });
      window.close();
    } catch {
      statusEl.textContent = "Failed to extract job. Try refreshing the Handshake page.";
      statusEl.classList.add("error");
      addBtn.innerHTML = "Add to CoopHunt";
      addBtn.disabled = false;
    }
  });
}

init();
