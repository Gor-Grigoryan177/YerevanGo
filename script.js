"use strict";

(() => {
  // Configuration for all dynamic messages.
  const MESSAGES = {
  "en": {
    "menu": "Menu",
    "close_menu": "Close menu",
    "choose_topic": "Please choose a topic.",
    "required": "Please complete this field.",
    "name_short": "Please enter at least 2 characters for your name.",
    "email_invalid": "Please enter an email address such as name@example.com.",
    "message_short": "Please write at least 20 characters.",
    "too_long": "Please use no more than {maximum} characters.",
    "check_field": "Please check this field.",
    "invalid_form": "Please correct the highlighted fields, then check your message again.",
    "valid_form": "Your message passes the form checks. Nothing has been sent or saved by this website. You can review or copy the text in the form."
  },
  "hy": {
    "menu": "Մենյու",
    "close_menu": "Փակել մենյուն",
    "choose_topic": "Ընտրիր թեման։",
    "required": "Լրացրու այս դաշտը։",
    "name_short": "Անունը պետք է պարունակի առնվազն 2 նիշ։",
    "email_invalid": "Մուտքագրիր էլեկտրոնային հասցե, օրինակ՝ name@example.com։",
    "message_short": "Գրիր առնվազն 20 նիշ։",
    "too_long": "Օգտագործիր առավելագույնը {maximum} նիշ։",
    "check_field": "Ստուգիր այս դաշտը։",
    "invalid_form": "Ուղղիր նշված դաշտերը, ապա կրկին ստուգիր հաղորդագրությունը։",
    "valid_form": "Հաղորդագրությունը համապատասխանում է ձևի կանոններին։ Կայքը ոչինչ չի ուղարկել կամ պահպանել։ Կարող ես վերանայել կամ պատճենել ձևում եղած տեքստը։"
  },
  "ru": {
    "menu": "Меню",
    "close_menu": "Закрыть меню",
    "choose_topic": "Выберите тему.",
    "required": "Заполните это поле.",
    "name_short": "Имя должно содержать не менее 2 символов.",
    "email_invalid": "Введите электронный адрес, например name@example.com.",
    "message_short": "Напишите не менее 20 символов.",
    "too_long": "Используйте не более {maximum} символов.",
    "check_field": "Проверьте это поле.",
    "invalid_form": "Исправьте выделенные поля и проверьте сообщение ещё раз.",
    "valid_form": "Сообщение соответствует правилам формы. Сайт ничего не отправил и не сохранил. Вы можете просмотреть или скопировать текст из формы."
  }
};
  const t = MESSAGES[document.documentElement.lang] || MESSAGES.en;

  // Progressive enhancement: navigation is visible without JavaScript.
  const menuButton = document.querySelector(".nav-toggle");
  const navigation = document.querySelector("#primary-navigation");

  if (menuButton && navigation) {
    const mobileQuery = window.matchMedia("(max-width: 47.999rem)");
    function setMenu(open) {
      navigation.hidden = mobileQuery.matches && !open;
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.textContent = open ? t.close_menu : t.menu;
    }
    function updateNavigation() {
      menuButton.hidden = !mobileQuery.matches;
      setMenu(!mobileQuery.matches);
    }
    menuButton.addEventListener("click", () => {
      setMenu(menuButton.getAttribute("aria-expanded") !== "true");
    });
    navigation.addEventListener("click", (event) => {
      if (mobileQuery.matches && event.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && mobileQuery.matches && menuButton.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        menuButton.focus();
      }
    });
    mobileQuery.addEventListener("change", updateNavigation);
    updateNavigation();
  }

  // Animate only below-the-fold content and respect reduced-motion settings.
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const revealElements = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !motionQuery.matches) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    revealElements.forEach((element) => {
      if (element.getBoundingClientRect().top < window.innerHeight) return;
      element.classList.add("will-reveal");
      observer.observe(element);
    });
    motionQuery.addEventListener("change", (event) => {
      if (event.matches) {
        observer.disconnect();
        revealElements.forEach((element) => element.classList.add("is-visible"));
      }
    });
  }

  // Local form demonstration: no network requests or browser storage.
  const form = document.querySelector("#contact-form");
  if (form) {
    const fieldset = document.querySelector("#contact-fields");
    const status = document.querySelector("#form-status");
    const fields = Array.from(form.querySelectorAll("input, select, textarea"));
    let attemptedSubmit = false;

    function getError(field) {
      const value = field.value.trim();
      if (!value) return field.id === "topic" ? t.choose_topic : t.required;
      if (field.id === "name" && value.length < 2) return t.name_short;
      if (field.id === "email" && field.validity.typeMismatch) return t.email_invalid;
      if (field.id === "message" && value.length < 20) return t.message_short;
      if (field.maxLength > 0 && value.length > field.maxLength) return t.too_long.replace("{maximum}", field.maxLength);
      if (!field.validity.valid) return t.check_field;
      return "";
    }

    function validateField(field) {
      const error = getError(field);
      document.getElementById(`${field.id}-error`).textContent = error;
      if (error) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
      return error === "";
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      attemptedSubmit = true;
      fields.forEach((field) => { field.value = field.value.trim(); });
      const firstInvalid = fields.map(validateField).indexOf(false);
      if (firstInvalid !== -1) {
        status.classList.add("is-error");
        status.textContent = t.invalid_form;
        fields[firstInvalid].focus();
        return;
      }
      status.classList.remove("is-error");
      status.textContent = t.valid_form;
      // Keep the unsent message available for review and copying.
    });
    fields.forEach((field) => {
      field.addEventListener("input", () => {
        status.textContent = "";
        status.classList.remove("is-error");
        if (attemptedSubmit) validateField(field);
      });
      field.addEventListener("blur", () => {
        if (attemptedSubmit || field.value.trim()) validateField(field);
      });
    });
    // This order prevents submission when JavaScript is unavailable.
    form.noValidate = true;
    fieldset.disabled = false;
  }
})();
