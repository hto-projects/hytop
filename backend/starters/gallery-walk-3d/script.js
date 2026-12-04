const wallColor = "#FFD";
const hallWidth = 20;
const hallHeight = 12;

const pictureFrameColor = "black";
const rugColor = "red";
const rugWidth = 8;
const rugHeight = .1;
const spotlightIntensity = 1;
const visionLightColor = "white";
const visionLightIntensity = 20;
const walkSpeed = .05;
const gallerySpacing = 25;

let paused = false;

function togglePause() {
    paused = !paused;
}

document.addEventListener("DOMContentLoaded", () => {
    const skyColor = "black";
    const myGalleryScene = document.querySelector("#gallery");
    const allImgIds = [...document.querySelectorAll("img")].map(i => i.id);
    const hallLength = 50 + allImgIds.length * gallerySpacing;

    const myLight = document.querySelector("a-light");
    myLight.setAttribute("color", visionLightColor);
    myLight.setAttribute("intensity", visionLightIntensity);

    const aSky = document.createElement("a-sky");
    aSky.setAttribute("color", skyColor);
    myGalleryScene.appendChild(aSky);

    const aRug = document.createElement("a-box");
    aRug.setAttribute("roughness", 1);
    
    aRug.setAttribute("color", rugColor);
    aRug.setAttribute("width", rugWidth);
    aRug.setAttribute("height", rugHeight);
    aRug.setAttribute("depth", hallLength + 100);
    aRug.setAttribute("position", `0 0 ${gallerySpacing - hallLength / 2}`);
    myGalleryScene.appendChild(aRug);

    const aFloor = document.createElement("a-plane");
    aFloor.setAttribute("color", wallColor);
    aFloor.setAttribute("rotation", "-90 0 0");
    aFloor.setAttribute("position", `0 0 ${gallerySpacing - hallLength / 2}`);
    aFloor.setAttribute("width", hallWidth);
    aFloor.setAttribute("height", hallLength + 100);
    myGalleryScene.appendChild(aFloor);

    const aCeiling = document.createElement("a-plane");
    aCeiling.setAttribute("color", wallColor);
    aCeiling.setAttribute("rotation", "90 0 0");
    aCeiling.setAttribute("position", `0 ${hallHeight} ${gallerySpacing - hallLength / 2}`);
    aCeiling.setAttribute("width", hallWidth);
    aCeiling.setAttribute("height", hallLength + 100);
    myGalleryScene.appendChild(aCeiling);

    const aWallLeft = document.createElement("a-plane");
    aWallLeft.setAttribute("color", wallColor);
    aWallLeft.setAttribute("rotation", "0 90 0");
    aWallLeft.setAttribute("position", `${-1 * (hallWidth / 2)} ${hallHeight / 2} ${gallerySpacing - hallLength / 2}`);
    aWallLeft.setAttribute("width", hallLength + 100);
    aWallLeft.setAttribute("height", hallHeight);
    myGalleryScene.appendChild(aWallLeft);

    const aWallRight = document.createElement("a-plane");
    aWallRight.setAttribute("color", wallColor);
    aWallRight.setAttribute("rotation", "0 -90 0");
    aWallRight.setAttribute("position", `${(hallWidth / 2)} ${hallHeight / 2} ${gallerySpacing - hallLength / 2}`);
    aWallRight.setAttribute("width", hallLength + 100);
    aWallRight.setAttribute("height", hallHeight);
    myGalleryScene.appendChild(aWallRight);

    let currentSideLeft = true;
    for (let i = 0; i < allImgIds.length; i++) {
        const currentId = allImgIds[i];
        placePicture(currentId, currentSideLeft, i, myGalleryScene);
        currentSideLeft = !currentSideLeft;
    }

    const riggy = document.querySelector("#rig");
    let movingForward = true;
    let turning = false;

    setInterval(() => {
        if (paused) return;

        const currentPos = riggy.getAttribute("position");
        const currentRot = riggy.getAttribute("rotation");

        if (turning) {
            if (movingForward && currentRot.y < 180) {
                currentRot.y += 1;
            } else if (!movingForward && currentRot.y < 360) {
                currentRot.y += 1;
            } else {
                turning = false;
                movingForward = !movingForward;
                if (movingForward) {
                    currentRot.y = 0;
                }
            }

            riggy.setAttribute("rotation", currentRot);
            return;
        }

        if (movingForward && currentPos.z > gallerySpacing-hallLength) {
            currentPos.z -= walkSpeed;
        } else if (!movingForward && currentPos.z < 0) {
            currentPos.z += walkSpeed;
        } else {
            turning = true;
        }
    }, 10);
});

function placePicture(picId, gallerySideLeft, picNum, gallScene) {
    const aImgEntity = document.createElement("a-entity");

    const gsf = gallerySideLeft ? -1 : 1;
    const pushDistanceZ = (picNum+1) * -gallerySpacing;
    const midHeight = hallHeight / 2;

    aImgEntity.setAttribute("position", `${(hallWidth / 2) * gsf} ${midHeight} ${pushDistanceZ}`);

    aImgEntity.innerHTML = `
<a-box color="${pictureFrameColor}" depth="${midHeight + .2}" height=".2" width=".2" position="0 ${midHeight / 2 - 1} 0"></a-box>
<a-box color="${pictureFrameColor}" depth="${midHeight + .2}" height=".2" width=".2" position="0 ${midHeight / -2 - 1} 0"></a-box>
<a-box color="${pictureFrameColor}" depth=".2" height="${midHeight + .2}" width=".2" position="0 -1 ${midHeight / 2}"></a-box>
<a-box color="${pictureFrameColor}" depth=".2" height="${midHeight + .2}" width=".2" position="0 -1 ${midHeight / -2}"></a-box>
<a-image src="#${picId}" position="${-.1 * gsf} -1 0" width="${midHeight - .2}" height="${midHeight - .2}" rotation="0 ${gsf * -90} 0"></a-image>
<a-light type="spot" intensity="${midHeight * spotlightIntensity}" rotation="${midHeight * 2} ${gsf * -90} 0" color="#FFD" position="${gsf * -3} ${2+midHeight * -1} 0"></a-light>
    `;

    gallScene.appendChild(aImgEntity);
}
