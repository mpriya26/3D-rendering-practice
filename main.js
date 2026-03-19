var canvas;
var gl;

var program;

var near = 0.1;
var far = 100;

var lightPosition2 = vec4(50.0, -100.0, 0.0, 1.0);
var lightPosition = vec4(0.0, 0.0, 100.0, 1.0);

var lightAmbient = vec4(0.4, 0.4, 0.4, 1.0);
var lightDiffuse = vec4(1.0, 0.4, 0.7, 1.0);
var lightSpecular = vec4(0.4, 0.3, 0.2, 1.0);

var materialAmbient = vec4(0.4, 0.4, 0.4, 1.0);
var materialDiffuse = vec4(1.0, 1.0, 1.0, 1.0);
var materialSpecular = vec4(1.0, 1.0, 1.0, 1.0);
var materialShininess = 1.0;

var ambientColor, diffuseColor, specularColor;

var modelMatrix, viewMatrix, modelViewMatrix, projectionMatrix, normalMatrix;
var modelViewMatrixLoc, projectionMatrixLoc, normalMatrixLoc;
var eye;
var at = vec3(0.0, 0.0, 0.0);
var up = vec3(0.0, 1.0, 0.0);
var cameraOrbitRadius = 2;

var RX = 0;
var RY = 0;
var RZ = 0;

var MS = []; // The modeling matrix stack
var TIME = 0.0; // Realtime
var dt = 0.0;
var prevTime = 0.0;
var resetTimerFlag = true;

// These are used to store the current state of objects.
// In animation it is often useful to think of an object as having some DOF
// Then the animation is simply evolving those DOF over time.
var currentRotation = [0, 0, 0];
var catPosition = [0, 1, 0];
var bowlPosition = [40, 0.4, 0];
var SittingEndTime = 5;
var timeAtFoodBowl = 0;
var catScale = [0.8, 0.5, 0.4];

var pelletCount = 200;
var scrand = [];
var trrandx = [];
var trrandy = [];

var shaderMode = 1;

// For this example we are going to store a few different textures here
var textureFilePaths = ["FaceOfFatCrop3.jpg", "FurOfEvilTile.jpg", "bowl.jpg", "FurOfEvilTileBoil.jpg", "skiky.jpg"];
var textureArray = [];

// Setting the colour which is needed during illumination of a surface
function setColor(c) {
    ambientProduct = mult(lightAmbient, c);
    diffuseProduct = mult(lightDiffuse, c);
    specularProduct = mult(lightSpecular, materialSpecular);

    setLight();
}

// We are going to asynchronously load actual image files this will check if that call if an async call is complete
// You can use this for debugging
function isLoaded(im) {
    if (im.complete) {
        console.log("loaded");
        return true;
    } else {
        console.log("still not loaded!!!!");
        return false;
    }
}

// Helper function to load an actual file as a texture
// NOTE: The image is going to be loaded asyncronously (lazy) which could be
// after the program continues to the next functions. OUCH!
function loadFileTexture(tex, filename) {
    //create and initalize a webgl texture object.
    tex.textureWebGL = gl.createTexture();
    tex.image = new Image();
    tex.image.src = filename;
    tex.isTextureReady = false;
    tex.image.onload = function () {
        handleTextureLoaded(tex);
    };
}

// Once the above image file loaded with loadFileTexture is actually loaded,
// this funcion is the onload handler and will be called.
function handleTextureLoaded(textureObj) {
    //Binds a texture to a target. Target is then used in future calls.
    //Targets:
    // TEXTURE_2D           - A two-dimensional texture.
    // TEXTURE_CUBE_MAP     - A cube-mapped texture.
    // TEXTURE_3D           - A three-dimensional texture.
    // TEXTURE_2D_ARRAY     - A two-dimensional array texture.
    gl.bindTexture(gl.TEXTURE_2D, textureObj.textureWebGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); // otherwise the image would be flipped upsdide down

    //texImage2D(Target, internalformat, width, height, border, format, type, ImageData source)
    //Internal Format: What type of format is the data in? We are using a vec4 with format [r,g,b,a].
    //Other formats: RGB, LUMINANCE_ALPHA, LUMINANCE, ALPHA
    //Border: Width of image border. Adds padding.
    //Format: Similar to Internal format. But this responds to the texel data, or what kind of data the shader gets.
    //Type: Data type of the texel data
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureObj.image);

    //Set texture parameters.
    //texParameteri(GLenum target, GLenum pname, GLint param);
    //pname: Texture parameter to set.
    // TEXTURE_MAG_FILTER : Texture Magnification Filter. What happens when you zoom into the texture
    // TEXTURE_MIN_FILTER : Texture minification filter. What happens when you zoom out of the texture
    //param: What to set it to.
    //For the Mag Filter: gl.LINEAR (default value), gl.NEAREST
    //For the Min Filter:
    //gl.LINEAR, gl.NEAREST, gl.NEAREST_MIPMAP_NEAREST, gl.LINEAR_MIPMAP_NEAREST, gl.NEAREST_MIPMAP_LINEAR (default value), gl.LINEAR_MIPMAP_LINEAR.
    //Full list at: https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texParameter
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);

    //Generates a set of mipmaps for the texture object.
    /*
            Mipmaps are used to create distance with objects. 
        A higher-resolution mipmap is used for objects that are closer, 
        and a lower-resolution mipmap is used for objects that are farther away. 
        It starts with the resolution of the texture image and halves the resolution 
        until a 1x1 dimension texture image is created.
        */
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); //Prevents s-coordinate wrapping (repeating)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); //Prevents t-coordinate wrapping (repeating)
    gl.bindTexture(gl.TEXTURE_2D, null);
    console.log(textureObj.image.src);

    textureObj.isTextureReady = true;
}

// Takes an array of textures and calls render if the textures are created/loaded
// This is useful if you have a bunch of textures, to ensure that those files are
// actually loaded from disk you can wait and delay the render function call
// Notice how we call this at the end of init instead of just calling requestAnimFrame like before
function waitForTextures(texs) {
    setTimeout(function () {
        var n = 0;
        for (var i = 0; i < texs.length; i++) {
            console.log(texs[i].image.src);
            n = n + (texs[i].isTextureReady ? 1 : 0);
        }
        wtime = new Date().getTime();
        if (n != texs.length) {
            console.log(wtime + " not ready yet");
            waitForTextures(texs);
        } else {
            console.log("ready to render");
            render(0);
        }
    }, 5);
}

// This will use an array of existing image data to load and set parameters for a texture
// We'll use this function for procedural textures, since there is no async loading to deal with
function loadImageTexture(tex, image) {
    //create and initalize a webgl texture object.
    tex.textureWebGL = gl.createTexture();
    tex.image = new Image();

    //Binds a texture to a target. Target is then used in future calls.
    //Targets:
    // TEXTURE_2D           - A two-dimensional texture.
    // TEXTURE_CUBE_MAP     - A cube-mapped texture.
    // TEXTURE_3D           - A three-dimensional texture.
    // TEXTURE_2D_ARRAY     - A two-dimensional array texture.
    gl.bindTexture(gl.TEXTURE_2D, tex.textureWebGL);

    //texImage2D(Target, internalformat, width, height, border, format, type, ImageData source)
    //Internal Format: What type of format is the data in? We are using a vec4 with format [r,g,b,a].
    //Other formats: RGB, LUMINANCE_ALPHA, LUMINANCE, ALPHA
    //Border: Width of image border. Adds padding.
    //Format: Similar to Internal format. But this responds to the texel data, or what kind of data the shader gets.
    //Type: Data type of the texel data
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, texSize, texSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);

    //Generates a set of mipmaps for the texture object.
    /*
            Mipmaps are used to create distance with objects. 
        A higher-resolution mipmap is used for objects that are closer, 
        and a lower-resolution mipmap is used for objects that are farther away. 
        It starts with the resolution of the texture image and halves the resolution 
        until a 1x1 dimension texture image is created.
        */
    gl.generateMipmap(gl.TEXTURE_2D);

    //Set texture parameters.
    //texParameteri(GLenum target, GLenum pname, GLint param);
    //pname: Texture parameter to set.
    // TEXTURE_MAG_FILTER : Texture Magnification Filter. What happens when you zoom into the texture
    // TEXTURE_MIN_FILTER : Texture minification filter. What happens when you zoom out of the texture
    //param: What to set it to.
    //For the Mag Filter: gl.LINEAR (default value), gl.NEAREST
    //For the Min Filter:
    //gl.LINEAR, gl.NEAREST, gl.NEAREST_MIPMAP_NEAREST, gl.LINEAR_MIPMAP_NEAREST, gl.NEAREST_MIPMAP_LINEAR (default value), gl.LINEAR_MIPMAP_LINEAR.
    //Full list at: https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/texParameter
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); //Prevents s-coordinate wrapping (repeating)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); //Prevents t-coordinate wrapping (repeating)
    gl.bindTexture(gl.TEXTURE_2D, null);

    tex.isTextureReady = true;
}

// This just calls the appropriate texture loads for this example adn puts the textures in an array
function initTexturesForExample() {
    for (let t = 0; t < textureFilePaths.length; t++) {
        textureArray.push({});
        loadFileTexture(textureArray[textureArray.length - 1], textureFilePaths[t]);
    }
}

window.onload = function init() {
    canvas = document.getElementById("gl-canvas");

    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) {
        alert("WebGL isn't available");
    }

    gl.clearColor(0.0, 0.0, 0.0, 1.0);

    gl.enable(gl.DEPTH_TEST);

    //
    //  Load shaders and initialize attribute buffers
    //
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    setColor(materialDiffuse);

    // Initialize some shapes, note that the curved ones are procedural which allows you to parameterize how nice they look
    // Those number will correspond to how many sides are used to "estimate" a curved surface. More = smoother
    Cube.init(program);
    Cylinder.init(20, program);
    Cone.init(20, program);
    Sphere.init(32, program);
    SpikyBall.init(16, program);

    // Matrix uniforms
    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    normalMatrixLoc = gl.getUniformLocation(program, "normalMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");

    // Lighting Uniforms
    setLight();

    // Helper function just for this example to load the set of textures
    initTexturesForExample();

    waitForTextures(textureArray);

    setUpFood();
};

// Sets the modelview and normal matrix in the shaders
function setMV() {
    modelViewMatrix = mult(viewMatrix, modelMatrix);
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));
    normalMatrix = inverseTranspose(modelViewMatrix);
    gl.uniformMatrix4fv(normalMatrixLoc, false, flatten(normalMatrix));
}

// Sets the projection, modelview and normal matrix in the shaders
function setAllMatrices() {
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));
    setMV();
}

// Draws a 2x2x2 cube center at the origin
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawCube() {
    setMV();
    Cube.draw();
}

// Draws a sphere centered at the origin of radius 1.0.
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawSphere() {
    setMV();
    Sphere.draw();
}

// Draws a cylinder along z of height 1 centered at the origin
// and radius 0.5.
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawCylinder() {
    setMV();
    Cylinder.draw();
}

// Draws a cone along z of height 1 centered at the origin
// and base radius 1.0.
// Sets the modelview matrix and the normal matrix of the global program
// Sets the attributes and calls draw arrays
function drawCone() {
    setMV();
    Cone.draw();
}

function drawSpikyBall() {
    setMV();
    SpikyBall.draw();
}

// Post multiples the modelview matrix with a translation matrix
// and replaces the modeling matrix with the result
function gTranslate(x, y, z) {
    modelMatrix = mult(modelMatrix, translate([x, y, z]));
}

// Post multiples the modelview matrix with a rotation matrix
// and replaces the modeling matrix with the result
function gRotate(theta, x, y, z) {
    modelMatrix = mult(modelMatrix, rotate(theta, [x, y, z]));
}

// Post multiples the modelview matrix with a scaling matrix
// and replaces the modeling matrix with the result
function gScale(sx, sy, sz) {
    modelMatrix = mult(modelMatrix, scale(sx, sy, sz));
}

// Pops MS and stores the result as the current modelMatrix
function gPop() {
    modelMatrix = MS.pop();
}

// pushes the current modelViewMatrix in the stack MS
function gPush() {
    MS.push(modelMatrix);
}

function activateTexture(textureId, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);

    gl.bindTexture(gl.TEXTURE_2D, textureArray[textureId].textureWebGL);
    gl.uniform1i(gl.getUniformLocation(program, "texture" + unit), unit);
}

function render(timestamp) {
    dt = (timestamp - prevTime) / 1000.0;
    prevTime = timestamp;
    TIME += dt;

    gl.uniform1f(gl.getUniformLocation(program, "TIME"), TIME);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var splitRatio = 0.0001;

    var xOffset = 0.5;
    if (TIME < SittingEndTime) {
        eye = vec3(catPosition[0] + cameraOrbitRadius - xOffset, 1, 0);
    } else {
        var x = sinWave(0, cameraOrbitRadius, 1.0 / 10.0, 0.5);
        var y = sinWave(0, cameraOrbitRadius, 1.0 / 10.0, 0.75);
        eye = vec3(catPosition[0] + x - xOffset, 1, y);
    }

    if (TIME > 7 && TIME < 9) {
        splitRatio = (0.4 * (TIME - 7)) / 2;
    }
    if (TIME > 9) {
        splitRatio = 0.4;
    }
    if (TIME > timeAtFoodBowl + 2) {
        cameraOrbitRadius += 0.2 * dt;
    }

    gl.viewport(0, canvas.height * splitRatio, canvas.width, canvas.height * (1 - splitRatio));

    setColor(vec4(1.0, 1.0, 1.0, 1.0));

    // var r = 2;
    // var x = sinWave(0, r, 1.0 / 10.0, 0.0);
    // var y = sinWave(0, r, 1.0 / 10.0, 0.25);
    //eye = vec3(catPosition[0] + x - 0.5, 1, y);
    at = vec3(...catPosition);
    MS = []; // Initialize modeling matrix stack

    // initialize the modeling matrix to identity
    modelMatrix = mat4();

    // eye = [eye[0], eye[1] + 20.0, eye[2]];
    // at = [0, 20.0, 0];
    // set the camera matrix
    viewMatrix = lookAt(eye, at, up);

    // set the projection matrix
    projectionMatrix = perspective(90, 1 / (1 - splitRatio), near, far);

    // set all the matrices
    setAllMatrices();

    mainCatScene();

    if (TIME > 7) {
        gl.viewport(0, 0, canvas.width, canvas.height * splitRatio);
        projectionMatrix = perspective(35, 1 / splitRatio, near, far);
        modelMatrix = mat4();
        eye = vec3(bowlPosition[0] + 2, 0.8, 0.75);
        at = vec3(...catPosition);
        viewMatrix = lookAt(eye, at, up);
        // set all the matrices
        setAllMatrices();

        mainCatScene();
    }

    window.requestAnimFrame(render);
}

function mainCatScene() {
    if (catPosition[0] < bowlPosition[0] - 1) {
        timeAtFoodBowl = TIME + dt;
    }

    activateTexture(1, 0);
    activateTexture(3, 1);
    setShaderMode(1);
    activateTexture(1, 0);
    materialShininess = 1.0;
    setColor(vec4(1.0, 1.0, 1.0, 1.0));
    lightPosition2 = vec4(0.0, -100.0, 0.0, 1.0);
    setLight();

    gPush(); //catbody
    {
        if (TIME < SittingEndTime - 3) {
            currentRotation[2] = 20;
        } else if (TIME > SittingEndTime - 3 && TIME < SittingEndTime) {
            currentRotation[2] = currentRotation[2] - (20 / 3) * dt;
        } else if (TIME < timeAtFoodBowl) {
            catPosition[0] = catPosition[0] + 0.3 * dt;
        } else if (TIME > timeAtFoodBowl + 2) {
            catScale[2] = catScale[2] + 0.1 * dt;
            catScale[1] = catScale[1] + 0.05 * dt;
        }

        gTranslate(...catPosition);
        gRotate(currentRotation[2], 0, 0, 1);

        gPush(); //catbodyscale
        {
            gScale(...catScale);
            gRotate(-90, 1, 0, 0);
            gRotate(180, 0, 0, 1);
            drawSphere();
        }
        gPop(); //catbodyscale

        tail();

        var back = 0.4;
        var forward = 0.3;
        var width = 0.17;
        var legDownPos = 0.4;
        var angle = sinWave(0, 30, 0.5, 0);

        if (TIME < SittingEndTime) {
            catlegs([forward, -legDownPos, width / 2], 30); //front
            catlegs([forward, -legDownPos, -width / 2], 30); //front
            catlegs([-back, -legDownPos, -width / 2], 30); //back
            catlegs([-back, -legDownPos, width / 2], -30); //back
        } else if (catPosition[0] < bowlPosition[0] - 1) {
            catlegs([forward, -legDownPos, width / 2], angle); //front
            catlegs([forward, -legDownPos, -width / 2], -angle * (32 / 30)); //front
            catlegs([-back, -legDownPos, -width / 2], angle); //back
            catlegs([-back, -legDownPos, width / 2], -angle); //back
        } else {
            catlegs([forward, -legDownPos, width / 2], 0); //front
            catlegs([forward, -legDownPos, -width / 2], 0); //front
            catlegs([-back, -legDownPos, -width / 2], 0); //back
            catlegs([-back, -legDownPos, width / 2], 0); //back
        }

        gPush(); //head
        {
            var wiggle = sinWave(1, 2, 1, 0);
            if (TIME < SittingEndTime - 3) {
                currentRotation[0] = -50;
            } else if (TIME > SittingEndTime - 3 && TIME < SittingEndTime) {
                currentRotation[0] = currentRotation[0] + (50 / 3) * dt;
            } else if (timeAtFoodBowl < TIME && TIME < timeAtFoodBowl + 2) {
                currentRotation[0] = currentRotation[0] - (30 / 2) * dt;
            } else if (timeAtFoodBowl < TIME) {
                gRotate(wiggle, 1, 1, 0);
            }

            gTranslate(1, 0.1, 0);
            gTranslate(-0.3, -0.15, 0);
            gRotate(currentRotation[0], 0, 0, 1);
            gTranslate(0.3, 0.15, 0);
            gScale(0.3, 0.3, 0.3);

            gPush();
            {
                gRotate(-90, 1, 0, 0);
                gRotate(180, 0, 1, 0);
                activateTexture(0, 0);
                drawSphere();
                activateTexture(1, 0);
            }
            gPop();

            wiggle = 0;
            if (timeAtFoodBowl < TIME) {
                wiggle = sinWave(0, 1.7, 1, 0.25);
            }

            gPush(); //earwiggle
            {
                ears([0.2, 0.8, 0.8], 300, 1, wiggle, [1, 0, 0]);
                ears([0.2, 0.8, -0.8], 300, -1, wiggle, [0, 1, 1]);
            }
            gPop(); //earwiggle
        }
        gPop(); //head
    }
    gPop(); //catbody

    gPush(); //floor
    {
        gTranslate(0, 0.29, 0);
        setColor(vec4(1.0, 1.0, 1.0, 1.0));
        gPush();
        {
            gScale(500, 0.005, 500);
            activateTexture(2, 0);
            setShaderMode(2);
            drawCube();
            activateTexture(1, 0);
            setShaderMode(0);
        }
        gPop();
    }
    gPop(); //floor

    gPush(); //foodbowl
    {
        foodBowl();
    }
    gPop(); // foodbowl

    if (TIME < timeAtFoodBowl) {
        setColor([0.4, 1.0, 0.5, 1.0]);
        activateTexture(4, 0);
        thrownObsticle([catPosition[0] + -5, -3.0, 10], [-1, 14, -6], 4.0, 0.5, drawCone);
        thrownObsticle([catPosition[0] + -4, -2.0, -10], [2, 11, 6], 3.0, 0.3, drawSpikyBall);
        thrownObsticle([catPosition[0] + -3, -4.0, 9], [1, 12, -5], 2.5, 0.2, drawCylinder);
        thrownObsticle([catPosition[0] + 1, -2.5, -4], [1.5, 12, 2], 3.2, 0.7, drawCube);
        thrownObsticle([catPosition[0] + 2, -2.0, 10], [-2, 12, -6], 4.0, 0.5, drawSpikyBall);
        thrownObsticle([catPosition[0] + 5, -3.0, -8], [-1, 15, 6], 4.5, 0.4, drawCone);
        thrownObsticle([catPosition[0] + 6, -4.0, -7], [1, 12, 5], 3.5, 0.8, drawSpikyBall);
        thrownObsticle([catPosition[0] + 8, -2.5, 4], [-1.5, 15, -2], 2.9, 0.2, drawCube);
        thrownObsticle([catPosition[0] + 2.0, -3.2, -8.1], [0, 8.72, 9.2], 3.0, 0.2, drawSpikyBall, 13.53 - 0.88);
    }

    hammer(10.0, 0.4);
    // hammer(30.0, 0.45);
}

function thrownObsticle(start, vel, loopLen, scale, drawObject, timeOffset = 0.0) {
    gPush();
    {
        gTranslate(...parabola(start, vel, -9.81, (TIME - timeOffset) % loopLen));
        gScale(scale, scale, scale);
        gRotate(1.5 * 360.0 * TIME, ...vel);
        drawObject();
    }
    gPop();
}

function catlegs(position, angle) {
    var legThickness = 0.05;
    var length = 0.2;

    gPush(); //legs
    {
        gTranslate(...position);
        gRotate(angle, 0, 0, -1);
        gTranslate(0, -length / 2, 0);

        gPush(); //legsscale
        {
            gScale(legThickness, length, legThickness);
            drawCube();
        }
        gPop(); //legsscale

        gPush(); // Feet
        {
            gTranslate(0.014, -0.19, 0);
            {
                gScale(0.08, 0.05, 0.08);
                drawSphere();
            }
        }
        gPop(); // Feet
    }
    gPop(); //legs
}

function tail() {
    var skinnyness = 0.05;
    var length = 0.2;
    gPush(); // tail
    {
        for (let t = 0; t < 1; t++) {
            gTranslate(-0.6, 0, 0);

            gPush(); // tail t
            {
                for (let s = 0; s < 4; s++) {
                    gRotate(sinWave(0, 20, 0.1, 0.9 * s - 0.25), 0, 0, 1);
                    gTranslate(0.2, 0, 0);
                    gTranslate(-0.4, 0, 0);

                    gPush(); // Seg s
                    {
                        gScale(length, skinnyness, skinnyness);
                        drawSphere();
                    }
                    gPop(); // Seg s
                }
            }
            gPop(); // tail t
        }
    }
    gPop(); // tail
}

function sinWave(offset, amplitude, frequency, phaseOffset) {
    return offset + amplitude * Math.cos(2.0 * Math.PI * (frequency * TIME + phaseOffset));
}

function ears(position, rotation, rAmount, wiggle, wiggleAxis) {
    gPush(); // ear
    {
        gRotate(wiggle, ...wiggleAxis);
        gTranslate(...position);
        gScale(1, 1, rAmount);
        gRotate(rotation, 1, 0, 1);
        gScale(0.3, 0.5, 0.5);
        drawCone();
    }
    gPop(); // ear
}

function foodBowl() {
    gTranslate(...bowlPosition);
    gRotate(-90, 1, 0, 0);
    gRotate(300, 0, 0, 1);

    gPush();
    {
        gScale(1, 1, 0.25);
        activateTexture(2, 0);
        setColor(vec4(0.5, 0.0, 0.8, 1.0));
        materialShininess = 100;
        lightPosition2 = vec4(100.0, 20.0, 100.0, 1.0);
        setLight();
        drawCylinder();
        activateTexture(1, 0);
        materialShininess = 1.0;
        setLight();
    }
    gPop();

    gPush(); // FoodPellets
    {
        gTranslate(0.0, 0.0, 0.05);
        setColor(vec4(0.7, 0.5, 0.2, 1.0));
        for (let i = 0; i < pelletCount; i++) {
            gPush(); // Pellet i
            {
                gTranslate(trrandx[i], trrandy[i], 0);
                gScale(scrand[i], scrand[i], scrand[i]);

                drawSphere();
            }
            gPop(); // Pellet i
        }
        setColor(vec4(1.0, 1.0, 1.0, 1.0));
        lightPosition2 = vec4(0.0, -100.0, 0.0, 1.0);
        setLight();
    }
    gPop(); // FoodPellets
}

function setUpFood() {
    var bowlR = 0.4;
    for (let i = 0; i < pelletCount; i++) {
        var x, y;
        do {
            x = 2.0 * (Math.random() - 0.5) * bowlR;
            y = 2.0 * (Math.random() - 0.5) * bowlR;
        } while (x * x + y * y > bowlR * bowlR);

        trrandx.push(x);
        trrandy.push(y);
    }

    for (let i = 0; i < pelletCount; i++) {
        scrand.push(Math.random() * 0.1);
    }
}

function setShaderMode(mode) {
    gl.uniform1i(gl.getUniformLocation(program, "shaderMode"), mode);
}

function setLight() {
    gl.uniform4fv(gl.getUniformLocation(program, "ambientProduct"), flatten(ambientProduct));
    gl.uniform4fv(gl.getUniformLocation(program, "diffuseProduct"), flatten(diffuseProduct));
    gl.uniform4fv(gl.getUniformLocation(program, "specularProduct"), flatten(specularProduct));
    gl.uniform4fv(gl.getUniformLocation(program, "lightPosition"), flatten(lightPosition2));
    gl.uniform1f(gl.getUniformLocation(program, "shininess"), materialShininess);
}

function parabola(startPos, initVel, g, t) {
    let x = startPos[0] + t * initVel[0];
    let y = startPos[1] + t * initVel[1] + 0.5 * g * t * t;
    let z = startPos[2] + t * initVel[2];
    return [x, y, z];
}

function hammer(offset, timing) {
    const structureLength = 20.0;
    gPush();
    {
        gRotate(90, 0, 1, 0);
        gTranslate(-structureLength, 0.0, offset);

        gPush();
        {
            gTranslate(0, 0.5 * structureLength, 0);
            gRotate(90.0, 1, 0, 0);
            gScale(1.0, 1.0, structureLength);
            drawCylinder();
        }
        gPop();

        gTranslate(0.0, structureLength, 0.0);

        gPush();
        {
            gTranslate(0.5 * structureLength, 0.0, 0.0);
            gRotate(90.0, 1, 0, 0);
            gScale(structureLength, 1.0, 1.0);
            gRotate(90.0, 0, 1, 0);
            drawCylinder();
        }
        gPop();

        gTranslate(structureLength, 0.0, 0.0);

        const width = 0.2;
        const length = 3.0;
        const maxA = 15.466;
        const minA = 2.0;
        const speedFactor = 30.0;
        const angle = Math.max(Math.min(sinWave(0.0, speedFactor, 1 / 20.0, timing), maxA), minA);

        gRotate(90.0, 0, 1, 0);

        for (let depth = 0; depth < 20; depth++) {
            gRotate(-90.0, 0, 1, 0);
            gRotate(angle + 90.0, 1, 0, 0);

            gPush();
            {
                gTranslate(0.0, 0.5 * length, 0.0);
                gRotate(90.0, 1, 0, 0);
                gScale(width, width, length);
                drawCylinder();
            }
            gPop();

            gTranslate(0.0, length, 0.0);
            gRotate(-angle - 90.0, 1, 0, 0);
        }

        const headSize = 2.0;
        gPush();
        {
            gTranslate(0.0, -headSize, 0.0);
            gScale(headSize, headSize, headSize);
            drawCube();
        }
        gPop();
    }
    gPop();
}
