(function () {
  "use strict";

  var config = window.EDITIO_CONFIG || {};
  var supportCopy = window.EDITIO_SUPPORT_COPY;

  function setupMenu() {
    var button = document.querySelector("[data-menu-toggle]");
    var navigation = document.querySelector("[data-site-nav]");
    if (!button || !navigation) return;

    function closeMenu(restoreFocus) {
      if (button.getAttribute("aria-expanded") !== "true") return;
      button.setAttribute("aria-expanded", "false");
      navigation.classList.remove("is-open");
      document.body.classList.remove("menu-open");
      if (restoreFocus) button.focus();
    }

    button.addEventListener("click", function () {
      var opening = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(opening));
      navigation.classList.toggle("is-open", opening);
      document.body.classList.toggle("menu-open", opening);
    });

    navigation.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () { closeMenu(false); });
    });

    document.addEventListener("focusin", function (event) {
      if (event.target !== button && !navigation.contains(event.target)) closeMenu(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMenu(true);
    });

    var wideScreen = window.matchMedia("(min-width: 921px)");
    var releaseMenuOnResize = function (event) {
      if (event.matches) closeMenu(false);
    };
    if (wideScreen.addEventListener) wideScreen.addEventListener("change", releaseMenuOnResize);
    else wideScreen.addListener(releaseMenuOnResize);
  }

  function setupHeader() {
    var header = document.querySelector("[data-site-header]");
    if (!header) return;
    var update = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  function setupFaq() {
    var items = document.querySelectorAll(".faq-item");
    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        items.forEach(function (other) {
          if (other !== item) other.removeAttribute("open");
        });
      });
    });
  }

  function setupPhoneGallery() {
    var carousel = document.querySelector("[data-phone-carousel]");
    var slides = Array.prototype.slice.call(document.querySelectorAll("[data-phone-slide]"));
    var dots = Array.prototype.slice.call(document.querySelectorAll("[data-phone-dot]"));
    var previous = document.querySelector("[data-phone-previous]");
    var next = document.querySelector("[data-phone-next]");
    if (!carousel || slides.length < 2 || !dots.length || !previous || !next) return;

    var activeIndex = 0;
    var scrollFrame = 0;
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function normalizedIndex(index) {
      return (index + slides.length) % slides.length;
    }

    function updatePagination(index) {
      activeIndex = normalizedIndex(index);
      dots.forEach(function (dot, dotIndex) {
        dot.setAttribute("aria-current", String(dotIndex === activeIndex));
      });
    }

    function scrollToSlide(index, behavior) {
      var targetIndex = normalizedIndex(index);
      var left = carousel.clientWidth * targetIndex;
      updatePagination(targetIndex);
      if (typeof carousel.scrollTo === "function") {
        carousel.scrollTo({ left: left, behavior: reduceMotion.matches ? "auto" : behavior });
      } else {
        carousel.scrollLeft = left;
      }
    }

    carousel.addEventListener("scroll", function () {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(function () {
        scrollFrame = 0;
        if (!carousel.clientWidth) return;
        updatePagination(Math.round(carousel.scrollLeft / carousel.clientWidth));
      });
    }, { passive: true });

    carousel.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      scrollToSlide(activeIndex + (event.key === "ArrowRight" ? 1 : -1), "smooth");
    });

    previous.addEventListener("click", function () { scrollToSlide(activeIndex - 1, "smooth"); });
    next.addEventListener("click", function () { scrollToSlide(activeIndex + 1, "smooth"); });
    dots.forEach(function (dot) {
      dot.addEventListener("click", function () {
        scrollToSlide(Number(dot.dataset.phoneDot), "smooth");
      });
    });

    window.addEventListener("resize", function () {
      scrollToSlide(activeIndex, "auto");
    });
    updatePagination(0);
  }

  function setupSupportForm() {
    var dialog = document.querySelector("[data-support-dialog]");
    var form = document.querySelector("[data-support-form]");
    var fileInput = document.querySelector("[data-support-file]");
    var fileName = document.querySelector("[data-support-file-name]");
    var status = document.querySelector("[data-support-status]");
    var submitButton = form && form.querySelector('button[type="submit"]');
    var openButtons = document.querySelectorAll("[data-support-open]");
    var closeButtons = document.querySelectorAll("[data-support-close]");
    var maxAttachmentSize = 10 * 1024 * 1024;
    var opener = null;
    var invalidField = null;
    var fieldDescription = null;
    var draftRevision = 0;

    if (!dialog || !form || !fileInput || !fileName || !status || !submitButton || !openButtons.length || !supportCopy) return;
    fileName.textContent = supportCopy.noAttachment;

    function setStatus(message, type) {
      status.textContent = message || "";
      status.dataset.type = type || "";
    }

    function clearFieldError() {
      if (!invalidField) return;
      invalidField.removeAttribute("aria-invalid");
      if (fieldDescription) invalidField.setAttribute("aria-describedby", fieldDescription);
      else invalidField.removeAttribute("aria-describedby");
      invalidField = null;
      fieldDescription = null;
    }

    function showFieldError(field, message) {
      invalidField = field;
      fieldDescription = field.getAttribute("aria-describedby");
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", fieldDescription ? fieldDescription + " " + status.id : status.id);
      setStatus(message, "error");
      field.focus();
    }

    function openDialog(event) {
      opener = event.currentTarget;
      if (!config.apiBaseUrl) setStatus(supportCopy.previewUnavailable, "info");
      document.body.classList.add("support-dialog-open");
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      form.elements.fullName.focus();
    }

    function finishClose() {
      document.body.classList.remove("support-dialog-open");
      if (invalidField) {
        clearFieldError();
        setStatus("", "");
      }
      if (opener) opener.focus();
      opener = null;
    }

    function closeDialog() {
      if (typeof dialog.close === "function") dialog.close();
      else {
        dialog.removeAttribute("open");
        finishClose();
      }
    }

    openButtons.forEach(function (button) {
      button.addEventListener("click", openDialog);
    });

    closeButtons.forEach(function (button) {
      button.addEventListener("click", closeDialog);
    });

    dialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeDialog();
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeDialog();
    });

    dialog.addEventListener("close", finishClose);

    if (typeof dialog.showModal !== "function") {
      dialog.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeDialog();
        if (event.key !== "Tab") return;
        var focusable = dialog.querySelectorAll("button:not(:disabled), input, textarea, a[href]");
        var next = event.shiftKey ? focusable[focusable.length - 1] : focusable[0];
        var edge = event.shiftKey ? focusable[0] : focusable[focusable.length - 1];
        if (document.activeElement === edge) {
          event.preventDefault();
          next.focus();
        }
      });
    }

    fileInput.addEventListener("change", function () {
      draftRevision += 1;
      var file = fileInput.files && fileInput.files[0];
      if (file) {
        fileName.dataset.fileSelected = "true";
        fileName.textContent = file.name;
      } else {
        delete fileName.dataset.fileSelected;
        fileName.textContent = supportCopy.noAttachment;
      }
      if (invalidField === fileInput) clearFieldError();
      if (!invalidField && !submitButton.disabled) setStatus("", "");
    });

    form.addEventListener("input", function (event) {
      if (event.target === fileInput) return;
      draftRevision += 1;
      if (event.target === invalidField && invalidField.validity.valid) {
        clearFieldError();
        setStatus("", "");
      } else if (status.dataset.type === "success") {
        setStatus("", "");
      }
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (submitButton.disabled) return;
      var copy = supportCopy;
      clearFieldError();
      var firstInvalid = form.querySelector(":invalid");
      if (firstInvalid) {
        showFieldError(firstInvalid, firstInvalid.validity.typeMismatch ? copy.invalidEmail : copy.requiredFields);
        return;
      }

      var file = fileInput.files && fileInput.files[0];
      if (file && file.size > maxAttachmentSize) {
        showFieldError(fileInput, copy.fileTooLarge);
        return;
      }

      if (!config.apiBaseUrl) {
        setStatus(copy.previewUnavailable, "info");
        return;
      }

      var data = new FormData(form);
      var submittedRevision = draftRevision;
      var endpoint = config.apiBaseUrl + "/support/requests";
      var controller = new AbortController();
      var timeout = window.setTimeout(function () { controller.abort(); }, 30000);

      submitButton.disabled = true;
      submitButton.textContent = copy.sending;
      setStatus(copy.sending, "info");

      try {
        var response = await window.fetch(endpoint, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: data,
          signal: controller.signal
        });
        var rawBody = await response.text();
        var body = null;
        if (rawBody) {
          try {
            body = JSON.parse(rawBody);
          } catch (_error) {
            body = rawBody;
          }
        }

        if (!response.ok || body?.success !== true) {
          var errorCode = body && typeof body === "object" ? body.code : "";
          setStatus(errorCode === "SUPPORT_RATE_LIMITED" ? copy.rateLimited : copy.sendFailed, "error");
          return;
        }

        if (draftRevision !== submittedRevision) {
          setStatus(copy.sentDraftPreserved, "success");
          return;
        }
        form.reset();
        delete fileName.dataset.fileSelected;
        fileName.textContent = copy.noAttachment;
        setStatus(copy.sent, "success");
      } catch (_error) {
        setStatus(copy.networkError, "error");
      } finally {
        window.clearTimeout(timeout);
        submitButton.disabled = false;
        submitButton.textContent = supportCopy.sendButton;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupMenu();
    setupHeader();
    setupFaq();
    setupPhoneGallery();
    setupSupportForm();
    document.documentElement.classList.add("js");
  });
})();
