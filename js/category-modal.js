export function initCategoryModal() {
  const backdrop = document.getElementById("category-modal-backdrop");
  const modal = document.getElementById("category-full-modal");
  const modalTitle = document.getElementById("sln-full-modal-title");
  const modalKicker = document.getElementById("sln-full-modal-kicker");
  const modalShell = document.getElementById("sln-modal-content-shell");
  const closeBtn = document.getElementById("sln-full-modal-close");
  const menuToggleBtn = document.getElementById("sln-menu-toggle-btn");
  const pulldownNav = document.getElementById("sln-pulldown-nav");
  const topMenuWrap = document.getElementById("sln-top-menu-wrap");
  const gatedWrapper = document.getElementById("sln-gated-sections");

  // Always start with gated sections hidden on initial load
  if (gatedWrapper) {
    gatedWrapper.hidden = true;
  }

  function setPulldownOpen(isOpen) {
    if (!menuToggleBtn || !pulldownNav) return;
    menuToggleBtn.setAttribute("aria-expanded", String(isOpen));
    pulldownNav.hidden = !isOpen;
  }

  menuToggleBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    const expanded = menuToggleBtn.getAttribute("aria-expanded") === "true";
    setPulldownOpen(!expanded);
  });

  document.addEventListener("click", (event) => {
    if (pulldownNav && !pulldownNav.hidden && !event.target.closest("#sln-top-menu-wrap")) {
      setPulldownOpen(false);
    }
  });

  if (!backdrop || !modal || !modalTitle || !modalKicker || !modalShell) return;

  function setTopBannerVisible(visible) {
    if (!topMenuWrap) return;
    topMenuWrap.hidden = !visible;
    if (!visible) setPulldownOpen(false);
  }

  let lastFocusedEl = null;
  let parkedPlacements = [];

  function restoreParkedNodes() {
    for (let i = parkedPlacements.length - 1; i >= 0; i--) {
      const { node, marker } = parkedPlacements[i];
      if (marker && marker.parentNode) {
        marker.parentNode.insertBefore(node, marker);
        marker.remove();
      }
    }
    parkedPlacements = [];
  }

  function parkNode(node, label) {
    const marker = document.createComment(`modal-home:${label}`);
    node.parentNode?.insertBefore(marker, node.nextSibling);
    parkedPlacements.push({ node, marker });
    return node;
  }

  function createStaticBlock(contentNode, label) {
    const block = document.createElement("div");
    block.className = "sln-static-section-block";
    block.appendChild(parkNode(contentNode, label));
    return block;
  }

  function buildExpandedSectionView(sectionEl, slug) {
    const view = document.createElement("div");
    view.className = "sln-expanded-section-view";

    if (slug === "offerings") {
      const intro = sectionEl.querySelector(".section-intro");
      const grid = sectionEl.querySelector("#offerings-grid");
      if (intro) view.appendChild(createStaticBlock(intro, "offerings-intro"));
      if (grid) view.appendChild(createStaticBlock(grid, "offerings-grid"));
      return view;
    }
      
    if (slug === "approach") {
	  const container = sectionEl.querySelector(".container");
	  if (container) {
	      Array.from(container.children).forEach((child, idx) => {
		  view.appendChild(createStaticBlock(child, `approach-${idx}`));
	      });
	  }
	  return view;
    }

   
    if (slug === "faq") {
      const faqList = sectionEl.querySelector(".good-to-know-list");
      if (faqList) view.appendChild(createStaticBlock(faqList, "faq-list"));
      return view;
    }

    if (slug === "schedule") {
      const intro = sectionEl.querySelector(".section-intro");
      const gateBanner = sectionEl.querySelector("#discovery-gate-banner");
      const confirmBanner = sectionEl.querySelector("#booking-confirmation-banner");
      const introBundleOffer = sectionEl.querySelector("#intro-bundle-offer");
      const calInline = sectionEl.querySelector("#my-cal-inline");
      const calActions = sectionEl.querySelector(".cal-actions");
      const cancellationNotice = sectionEl.querySelector(".sln-cancellation-notice");
      const lookupForm = sectionEl.querySelector("#client-lookup-form")?.closest(".card");
      const bookingsPanel = sectionEl.querySelector("#my-bookings-panel");
      const instructorPanel = sectionEl.querySelector("#nelly-instructor-panel");

      [
        intro,
        gateBanner,
        confirmBanner,
        introBundleOffer,
        calInline,
        calActions,
        cancellationNotice,
        lookupForm,
        bookingsPanel,
      ].forEach((el, idx) => {
        if (el) view.appendChild(createStaticBlock(el, `sched-${idx}`));
      });

      if (instructorPanel) {
        const isInstructorHash = ["#instructor", "#nelly"].includes(
          (window.location.hash || "").toLowerCase()
        );
        instructorPanel.hidden = !isInstructorHash;
        instructorPanel.open = isInstructorHash;
        if (isInstructorHash) {
          view.appendChild(createStaticBlock(instructorPanel, "sched-instructor"));
        }
      }
      return view;
    }

    const container = sectionEl.querySelector(".container") || sectionEl;
    const children = Array.from(container.children).filter((el) => el.tagName !== "H2");
    if (children.length === 0) {
      view.appendChild(createStaticBlock(container, `${slug}-all`));
      return view;
    }

    children.forEach((child, idx) => view.appendChild(createStaticBlock(child, `${slug}-${idx}`)));
    return view;
  }

  let activeModalSlug = "";
  let closeTimer = null;

  function syncHeaderOffset() {
    const siteHeader = document.querySelector(".site-header");
    const h = siteHeader ? Math.ceil(siteHeader.getBoundingClientRect().height) : 72;
    document.documentElement.style.setProperty("--sln-header-h", `${h}px`);
  }

  syncHeaderOffset();
  window.addEventListener("resize", syncHeaderOffset);

  function setExpandedState(activeSlug = "") {
    activeModalSlug = activeSlug;
    document.querySelectorAll(".nav-links a[href^='#']").forEach((link) => {
      const slug = (link.getAttribute("href") || "").replace(/^#/, "").toLowerCase();
      link.setAttribute("aria-expanded", String(Boolean(activeSlug) && slug === activeSlug));
    });
  }

  function openCategoryModal(slug, labelText, triggerEl) {
    const cleanSlug = (slug || "").replace(/^#/, "").trim().toLowerCase();
    if (!cleanSlug) return;

    const targetSection = document.getElementById(cleanSlug);
    if (!targetSection) return;

    if (gatedWrapper && gatedWrapper.contains(targetSection)) {
      gatedWrapper.hidden = false;
    }

    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }

    const wasAlreadyOpen = !modal.hidden && modal.classList.contains("is-open");
    if (!wasAlreadyOpen) lastFocusedEl = triggerEl || document.activeElement;

    syncHeaderOffset();
    restoreParkedNodes();
    modalShell.innerHTML = "";

    const modalBody = document.getElementById("sln-full-modal-body");
    if (modalBody) modalBody.scrollTop = 0;

    const heading = targetSection.querySelector("h1, h2, h3");
    modalTitle.textContent = labelText || heading?.textContent?.trim() || cleanSlug;
    modalKicker.textContent = "Sounds Like Nel";

    const expandedView = buildExpandedSectionView(targetSection, cleanSlug);
    modalShell.appendChild(expandedView);

    if (cleanSlug === "schedule" && typeof window.mountCalInline === "function") {
      window.mountCalInline();
    }

    backdrop.hidden = false;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      modal.classList.add("is-open");
    });

    setPulldownOpen(false);
    setTopBannerVisible(true);
    setExpandedState(cleanSlug);
    if (!wasAlreadyOpen) closeBtn?.focus();
  }

  function closeCategoryModal() {
    if (modal.hidden) return;
    modal.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setExpandedState("");

    closeTimer = setTimeout(() => {
      modal.hidden = true;
      backdrop.hidden = true;
      restoreParkedNodes();
      modalShell.innerHTML = "";
      if (gatedWrapper) {
        gatedWrapper.hidden = true;
      }
      if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
        lastFocusedEl.focus();
      }
      setTopBannerVisible(true);
      lastFocusedEl = null;
      closeTimer = null;
    }, 240);
  }

  document.querySelectorAll(".nav-links a[href^='#']").forEach((link) => {
    link.setAttribute("aria-expanded", "false");
  });

  document.addEventListener("click", (event) => {
    const logoLink = event.target.closest(".site-header .logo");
    if (logoLink) {
      event.preventDefault();
      setPulldownOpen(false);
      if (!modal.hidden) closeCategoryModal();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const navLink = event.target.closest(".nav-links a[href^='#']");
    if (!navLink) return;

    const href = navLink.getAttribute("href") || "";
    const cleanSlug = href.replace(/^#/, "").trim().toLowerCase();
    if (navLink.hasAttribute("data-sln-main-page") || cleanSlug === "top" || cleanSlug === "home") {
      event.preventDefault();
      setPulldownOpen(false);
      if (!modal.hidden) closeCategoryModal();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!cleanSlug || !document.getElementById(cleanSlug)) return;

    event.preventDefault();
    if (!modal.hidden && activeModalSlug === cleanSlug) {
      closeCategoryModal();
      return;
    }
    const label = navLink.textContent?.trim() || "";
    openCategoryModal(cleanSlug, label, navLink);
  });

  document.addEventListener("click", (event) => {
    const scheduleCta = event.target.closest("a[href='#schedule']");
    if (!scheduleCta) return;
    event.preventDefault();
    openCategoryModal("schedule", "Schedule & Booking", scheduleCta);
  });

  closeBtn?.addEventListener("click", closeCategoryModal);
  backdrop.addEventListener("click", closeCategoryModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) closeCategoryModal();
  });

  // Handle direct hash navigation on initial load
  const initialHash = (window.location.hash || "").replace(/^#/, "").trim().toLowerCase();
  const gatedSlugs = new Set(["approach", "offerings", "schedule", "faq"]);
  if (gatedSlugs.has(initialHash)) {
    openCategoryModal(initialHash);
  } else if (initialHash === "instructor" || initialHash === "nelly") {
    openCategoryModal("schedule", "Schedule & Booking");
  }

  window.openCategoryModal = openCategoryModal;
  window.closeCategoryModal = closeCategoryModal;
  window.openCategoryDrawer = openCategoryModal;
  window.closeCategoryDrawer = closeCategoryModal;
}
