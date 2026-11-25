const articleHero = document.querySelector(".observer-hero");
const scrollToArticleTop = document.querySelector(".observer-top");

const articleTopObserver = new IntersectionObserver(([entry]) => {
  scrollToArticleTop.hidden = entry.isIntersecting || entry.boundingClientRect.top >= 0;
});
articleTopObserver.observe(articleHero);
