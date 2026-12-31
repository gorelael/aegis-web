/* One group of calculators at a time. Links to any section, reference or old address open the right group. */
(function(){
  const links=[...document.querySelectorAll(".jump a[data-g]")],groups=[...document.querySelectorAll("main [data-g]")];
  function open(move){const id=decodeURIComponent(location.hash.slice(1)),t=id&&document.getElementById(id),g=t&&t.closest("[data-g]"),k=g?g.dataset.g:"decay";
    groups.forEach(e=>e.hidden=e.dataset.g!==k);
    links.forEach(a=>a.dataset.g===k?a.setAttribute("aria-current","true"):a.removeAttribute("aria-current"));
    if(t&&move){const top=links.some(a=>a.hash==="#"+id)||id==="half-life";(top?document.querySelector(".jump"):t).scrollIntoView()}}
  addEventListener("hashchange",()=>open(true));open(true);
})();
