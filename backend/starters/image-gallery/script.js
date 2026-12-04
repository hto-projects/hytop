document.addEventListener("DOMContentLoaded", () => {
  const allImgs = document.querySelectorAll("img");
  const galleryContainer = document.querySelector(".gallery");

  for (let i = 0; i < allImgs.length; i++) {
    const currentImage = allImgs[i];
    currentImage.remove();

    const imgBox = document.createElement("div");
    imgBox.classList.add("img-box");
    imgBox.innerHTML = `<img src="${currentImage.src}"><p>${currentImage.getAttribute("caption")}</p>`;
    imgBox.onclick = () => {
      if (!imgBox.classList.contains("open")) {
        const bounding = imgBox.getBoundingClientRect();
        const centerX = (window.visualViewport.width / 2) - (bounding.width / 2);
        const centerY = (window.visualViewport.height / 2) - (bounding.height / 2);
        imgBox.style.translate = `${centerX - bounding.x}px ${centerY - bounding.y - 50}px`;
        imgBox.classList.add("open");
      } else {
        imgBox.style.translate = "none";
        imgBox.classList.remove("open");
      }
    };

    galleryContainer.appendChild(imgBox);
  }
});
