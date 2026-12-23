// Illustrated Overseer's office. The room art has no baked-in UI.
(function () {
  "use strict";
  var office = document.getElementById("biuro");
  if (!office) return;
  var dialog = office.querySelector(".office-detail"), content = dialog.querySelector(".office-detail-content");
  var opener = null;
  office.querySelectorAll("[data-office-open]").forEach(function (control) {
    control.addEventListener("click", function (event) {
      // Preserve direct repository links for modified clicks and old browsers.
      if (event.defaultPrevented || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || typeof dialog.showModal !== "function") return;
      var tpl = office.querySelector("#office-" + control.dataset.officeOpen);
      if (!tpl) return;
      event.preventDefault();
      opener = control;
      content.replaceChildren(tpl.content.cloneNode(true));
      if (!dialog.open) dialog.showModal();
    });
  });
  dialog.addEventListener("close", function () {
    content.replaceChildren();
    if (opener && office.classList.contains("on")) opener.focus({preventScroll: true});
    opener = null;
  });
  dialog.addEventListener("click", function (event) {
    if (event.target !== dialog) return;
    var box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  window.addEventListener("hashchange", function () { if (dialog.open) dialog.close(); });
})();
