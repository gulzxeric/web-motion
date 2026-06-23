// ============================================================
// Summer Afternoon - 人物運動 & 鏡頭跟隨 核心腳本提取
// 來源: https://summer-afternoon.vlucendo.com/
// 作者: Vicente Lucendo
// ============================================================

// ========================
// 1. 鍵盤/觸控/搖桿輸入 (controls class)
// ========================
const _v0$1 = new Vector3;

function validInitialEvent(s) {
    return (s.currentInput === "mouse" && s.button === 0) ||
           (s.currentInput === "touch" && s.finger === 0);
}

function validFocus() {
    return client.device === "desktop" ? client.visible && client.focused : client.visible;
}

function gamepadAxisNormalize(s = 0, e = 1) {
    return s * math.smoothstep(.15, .25, Math.abs(s)) * e;
}

class controls {
    constructor(e, i) {
        this._characters = e;
        // WASD / 方向鍵狀態 [前, 後, 左, 右]
        this._moveKeysPressed = [false, false, false, false];
        this._devSpeedUpPressed = false;
        this._jumpRequestTimeout = null;
        this._jumpKeyLocked = false;
        this._jumpRequestGamepad = false;
        this._isTouching = false;
        this._isDragging = false;
        this._touchDelta = new Vector2();
        this._mouseCenter = i.mouseCenter || new Vector2(0, -.45);
        this._mouseToggleCb = i.mouseToggleCb || false;
        this._mouseRightButtonTime = 0;
        this._controlTouchAmount = typeof i.controlTouchAmount === "number" ? i.controlTouchAmount : 75;
        this._controlMouseAmount = typeof i.controlMouseAmount === "number" ? i.controlMouseAmount : 200;
        this._browserActive = validFocus();
        this._circles = new circles(this);
        this._boundMouseDown = this._mouseDown.bind(this);
        this._boundMouseUp = this._mouseUp.bind(this);
        this._enabled = false;
    }

    _onActiveChange() {
        this._browserActive = validFocus();
        if (!this._browserActive) this._endInteraction();
    }

    // 按鍵事件: WASD / 方向鍵 / 空白鍵(跳躍)
    _onKey(e) {
        const isPressed = e.type === "keydown";
        switch (e.code) {
            case "KeyW": case "ArrowUp":    this._moveKeysPressed[0] = isPressed; break;
            case "KeyS": case "ArrowDown":  this._moveKeysPressed[1] = isPressed; break;
            case "KeyA": case "ArrowLeft":  this._moveKeysPressed[2] = isPressed; break;
            case "KeyD": case "ArrowRight": this._moveKeysPressed[3] = isPressed; break;
            case "Space": this._requestJump(isPressed); break;
        }
    }

    _requestJump(shouldJump = false) {
        if (shouldJump) {
            if (!this._jumpKeyLocked) {
                this._jumpKeyLocked = true;
                this._characters._localObject.jumpRequested = true;
                clearTimeout(this._jumpRequestTimeout);
                this._jumpRequestTimeout = setTimeout(() => {
                    this._characters._localObject.jumpRequested = false;
                }, 75);
            }
        } else {
            this._jumpKeyLocked = false;
        }
    }

    _onTouchStart(e) {
        if (!validInitialEvent(e)) return;
        if (e.currentInput === "mouse") {
            if (this._mouseToggleCb) this._mouseToggleCb(true);
        } else {
            this._isTouching = true;
            this._circles._moveCircle.position.x = e.position11.x;
            this._circles._moveCircle.position.y = e.position11.y;
        }
        this._isDragging = true;
        this._onTouchDrag(e);
    }

    _onTouchDrag(e) {
        if (!this._isDragging) return;
        if (e.currentInput === "mouse") {
            this._touchDelta.copy(e.position11).sub(this._mouseCenter);
            this._touchDelta.x *= -client.screen.w * .5;
            this._touchDelta.y *= client.screen.h * .5;
            this._touchDelta.divideScalar(this._controlMouseAmount).clampLength(-1, 1);
        } else {
            this._touchDelta.set(-e.dragged.x, -e.dragged.y)
                .divideScalar(this._controlTouchAmount)
                .clampLength(-1, 1);
        }
    }

    _onTouchEnd() {
        this._isTouching = false;
        this._isDragging = false;
        if (this._mouseToggleCb) this._mouseToggleCb(false);
        this._touchDelta.setScalar(0);
    }

    _onTouchClick(e) {
        if (e.currentInput !== "mouse") {
            this._requestJump(true);
            this._requestJump(false);
            if (e.finger !== 0) this._circles._animateJump(e);
        }
    }

    _mouseDown(e) {
        if (e.button === 2) this._mouseRightButtonTime = gsapWithCSS.ticker.time;
    }

    _mouseUp(e) {
        if (e.button === 2 && Math.max(.001, gsapWithCSS.ticker.time - this._mouseRightButtonTime) < .5) {
            this._requestJump(true);
            this._requestJump(false);
        }
    }

    // 每幀更新: 合併鍵盤 + 觸控 + 搖桿輸入
    _update() {
        this._circles._update();
        _v0$1.setScalar(0);
        if (!this._browserActive) return _v0$1;

        // 鍵盤輸入 (WASD/方向鍵)
        if (this._moveKeysPressed.includes(true)) {
            if (this._moveKeysPressed[0]) _v0$1.z += 1;  // 前
            if (this._moveKeysPressed[1]) _v0$1.z -= 1;  // 後
            if (this._moveKeysPressed[2]) _v0$1.x += 1;  // 左
            if (this._moveKeysPressed[3]) _v0$1.x -= 1;  // 右
            _v0$1.normalize();
        }

        // 觸控輸入
        _v0$1.x += this._touchDelta.x;
        _v0$1.z += this._touchDelta.y;

        // 搖桿輸入
        const gamepad = navigator.getGamepads()[0];
        if (this._enabled && gamepad) {
            if (gamepad.axes.length > 0) {
                _v0$1.x += gamepadAxisNormalize(gamepad.axes[0], -1);
                _v0$1.z += gamepadAxisNormalize(gamepad.axes[1], -1);
            }
            if (gamepad.buttons[0]) {
                if (gamepad.buttons[0].pressed) {
                    this._jumpRequestGamepad = true;
                    this._requestJump(true);
                } else if (this._jumpRequestGamepad) {
                    this._jumpRequestGamepad = false;
                    this._requestJump(false);
                }
            }
        }

        _v0$1.clampLength(-1, 1);
        if (this._devSpeedUpPressed) _v0$1.multiplyScalar(4);  // 除錯加速
        return _v0$1;
    }

    _endInteraction() {
        for (let e = 0; e < this._moveKeysPressed.length; e++) this._moveKeysPressed[e] = false;
        this._requestJump(false);
        this._devSpeedUpPressed = false;
        this._jumpRequestGamepad = false;
        this._onTouchEnd();
    }

    enable() {
        if (!this._enabled) {
            this._enabled = true;
            this._browserActive = validFocus();
            events.on("keydown", this._onKey, this);
            events.on("keyup", this._onKey, this);
            events.on("touch_start", this._onTouchStart, this);
            events.on("touch_drag", this._onTouchDrag, this);
            events.on("touch_end", this._onTouchEnd, this);
            events.on("touch_click", this._onTouchClick, this);
            events.on("touch2_click", this._onTouchClick, this);
            events.on("visibility_change", this._onActiveChange, this);
            events.on("focus_change", this._onActiveChange, this);
            global$2.interactionNode.addEventListener("mousedown", this._boundMouseDown);
            global$2.interactionNode.addEventListener("mouseup", this._boundMouseUp);
            global$2.interactionNode.addEventListener("mouseout", this._boundMouseUp);
        }
    }

    disable() {
        if (this._enabled) {
            this._enabled = false;
            events.off("keydown", this._onKey, this);
            events.off("keyup", this._onKey, this);
            events.off("touch_start", this._onTouchStart, this);
            events.off("touch_drag", this._onTouchDrag, this);
            events.off("touch_end", this._onTouchEnd, this);
            events.off("touch_click", this._onTouchClick, this);
            events.off("touch2_click", this._onTouchClick, this);
            events.off("visibility_change", this._onActiveChange, this);
            events.off("focus_change", this._onActiveChange, this);
            global$2.interactionNode.removeEventListener("mousedown", this._boundMouseDown);
            global$2.interactionNode.removeEventListener("mouseup", this._boundMouseUp);
            global$2.interactionNode.removeEventListener("mouseout", this._boundMouseUp);
            this._endInteraction();
        }
    }
}

// ========================
// 2. 鏡頭跟隨 (followCamera mixin)
// ========================
const _q0$1 = new Quaternion();
const _UP = new Vector3(0, 1, 0);
const _v0$4 = new Vector3();
const _v1$8 = new Vector3();

function followCamera(s) {
    return class extends s {
        constructor() {
            super();
            this.isFollowCamera = true;
            this.displacement.position.set(-.075, -.05);
            this.lerpPosition = .035;          // 位置跟隨速度
            this.enableRotate = false;
            this.enablePan = false;
            this.enableZoom = false;
            this.lerpRotate = .075;            // 旋轉跟隨速度
            this.lerpPan = client.device === "mobile" ? .175 : .15;
            this.lerpZoom = .05;               // 縮放跟隨速度
            this.minPolarAngle = .25;
            this.maxPolarAngle = Math.PI - .25;
            this._followedMesh = null;
            this._cameraCollisions = false;
            this._cameraRotationLerp = .03;
            this._cameraInactiveMultiplier = .025;
            this._followedMeshDistance = 1;
            this._followedMeshOffset = new Vector3();
            this._panTargetOffset = new Vector3();
            this.followSphericalZoom = 0;      // 動畫縮放偏移
        }

        // 設置跟隨目標
        follow({
            mesh = null,
            relativeCameraPosition = new Vector3(0, 1, -2),
            lookatMeshOffset = new Vector3(),
            cameraCollisions = true,
            cameraRotationLerp = .03,
            cameraInactiveMultiplier = .025
        } = {}) {
            if (!mesh) throw new Error("follow camera needs a mesh");

            if (this._firstUpdate) this._update();
            this._followedMesh = mesh;
            this._cameraCollisions = cameraCollisions;
            this._cameraRotationLerp = cameraRotationLerp;
            this._cameraInactiveMultiplier = cameraInactiveMultiplier;

            _v0$4.copy(relativeCameraPosition);
            this._followedMeshDistance = _v0$4.length();
            this._followedMeshOffset.copy(lookatMeshOffset);
            this._panTargetOffset.copy(lookatMeshOffset);

            // 初始化鏡頭位置到角色
            this._panTarget.copy(this._followedMesh._localObject.position).add(this._followedMeshOffset);
            this.baseTarget.copy(this._panTarget);
            this.basePosition.copy(_v0$4.add(this.baseTarget));
            this.snap();

            // 同步角色旋轉到鏡頭
            if (this._followedMesh._camera === this) {
                this._followedMesh._localObject.spherical.theta = this._spherical.theta;
                this._followedMesh._localObject.targetSpherical.theta = this._spherical.theta;
                if (this._followedMesh._collisionPhysics._canFly) {
                    this._followedMesh._localObject.spherical.phi = this._spherical.phi;
                    this._followedMesh._localObject.targetSpherical.phi = this._spherical.phi;
                }
            }
        }

        // 每幀跟隨更新
        _update() {
            if (this._followedMesh) {
                // 計算跟隨偏移 (根據角色旋轉)
                _v0$4.copy(this._followedMeshOffset)
                    .applyQuaternion(_q0$1.setFromAxisAngle(_UP, this._followedMesh._localObject.spherical.theta + Math.PI));
                this._panTargetOffset.lerp(_v0$4, math.lerpCoefFPS(.0125));

                // 更新目標位置 = 角色位置 + 偏移
                this._panTarget.copy(this._followedMesh._localObject.position).add(this._panTargetOffset);

                // 鏡頭旋轉跟隨角色方向
                _v0$4.setFromSpherical(this._spherical).setY(0).normalize();
                _v1$8.setFromSpherical(this._followedMesh._localObject.targetSpherical).setY(0).normalize();

                const dot = math.fit(_v0$4.dot(_v1$8), -1, 0, 0, 1);
                const mult = this._followedMesh._collisionPhysics._isMoving ? dot : this._cameraInactiveMultiplier;
                const lerpFactor = math.lerpCoefFPS(this._cameraRotationLerp * mult);
                const target = this._sphericalTarget;

                // 水平旋轉跟隨
                target.theta = math.lerp(
                    target.theta,
                    math.getShortestRotationAngle(target.theta, this._followedMesh._localObject.spherical.theta),
                    lerpFactor
                );

                // 垂直旋轉跟隨 (如果可飛行)
                if (this._canFly) {
                    target.phi = math.lerp(
                        target.phi,
                        math.getShortestRotationAngle(this._followedMesh._localObject.spherical.phi, target.phi),
                        lerpFactor
                    );
                }

                // 鏡頭碰撞檢測 - 防止穿牆
                let collided = false;
                if (this._cameraCollisions && this._followedMesh._collisionPhysics._collider) {
                    this._followedMesh._collisionPhysics._rayCaster.set(
                        this.baseTarget,
                        _v0$4.copy(this.basePosition).sub(this.baseTarget).normalize()
                    );
                    const hits = this._followedMesh._collisionPhysics._rayCaster
                        .intersectObject(this._followedMesh._collisionPhysics._collider);
                    if (hits.length > 0) {
                        const hit = hits[0];
                        if (hit.distance < this._followedMeshDistance) {
                            collided = true;
                            this._sphericalTarget.radius = Math.max(
                                this._followedMesh._collisionPhysics._charactersCapsule.radius * 1.25,
                                hit.distance * .9
                            );
                        }
                    }
                }

                // 恢復距離或應用縮放動畫
                if (!collided) this._sphericalTarget.radius = this._followedMeshDistance;
                this._sphericalTarget.radius += this.followSphericalZoom;
            }
            super._update();
        }
    };
}

// 工廠函數: 組合 baseCamera → orbitCamera → followCamera
function followCamera$1(s = "perspective") {
    const e = baseCamera(s);
    const i = orbitCamera(e);
    const r = followCamera(i);
    return new r();
}

// ========================
// 3. 場景基底類別 (scene)
// ========================
let uploadRT = null;

class scene extends Scene {
    constructor(e = {}) {
        super();
        // 選擇相機類型: orbit / follow / 預設
        const cameraType = e.orbit ? orbitCamera$1 : (e.follow ? followCamera$1 : camera);
        this.camera = new cameraType(e.cameraType);
        this.matrixWorldAutoUpdate = true;
        this.matrixAutoUpdate = false;
        this.beforeRenderCbs = [];
        this._textures = new Set();
        this._lastUpdate = -1;
        this.ready = miscutils.deferred();
        this.ready.then(() => { this._upload(); });
        this.uploaded = miscutils.deferred();
    }

    // 每幀更新: 調用 camera._update() 和 beforeRender 回調
    updateMatrixWorld(e) {
        if (this._lastUpdate !== renderInfo.time) {
            this._lastUpdate = renderInfo.time;
            this.camera._resize();
            this.camera._update();
            this.beforeRenderCbs.forEach(cb => cb());
        }
        super.updateMatrixWorld(e);
    }

    async _upload() { /* 上傳紋理 */ }
    debug() { /* 除錯工具 */ }
    dispose() { /* 清理 */ }
}

// ========================
// 4. 角色類別 (characters)
// ========================
class characters {
    constructor(e) {
        this.scene = e;
        this.ready = miscutils.deferred();
        this.seed = 0;
        this.init();
    }

    async init() {
        const [mesh, animations, collider] = await Promise.all([
            geometryLoader.skin("kid.bin", "kid-bones.bin"),
            Promise.all([
                "kid-idle.bin", "kid-run.bin",
                "kid-air.bin", "kid-bored.bin"
            ].map(a => geometryLoader.skinAnimation(a))),
            geometryLoader.load("collider.bin")
        ]);

        mesh.geometry.setAttribute("instanceSeed",
            new InstancedBufferAttribute(new Float32Array(128), 1));
        mesh.material = phongMaterial({ isCharacters: true });
        mesh.customDepthMaterial = depthCharsMaterial();
        this.changeColor();

        events.on("webgl_character_randomize_color", this.changeColor, this);
        events.on("webgl_character_controls_enable", this.enableControls, this);

        const colliderMesh = new Mesh(collider);

        // === 角色核心配置 ===
        this.mesh = new characters$1(mesh, animations, {
            animationsOptions: [
                { speed: 1 },      // idle
                { speed: 1.1 },    // run
                { speed: 1 },      // air
                { speed: 1 }       // bored
            ],
            colliderMesh: colliderMesh,
            radiusPercentage: .2,
            floorDetectInclination: .8,
            positionForce: .005,         // 位移力
            damp: .92,                   // 速度阻尼
            initialPosition: [12.2, 2.25, -58],  // 初始位置
            initialRadius: 4,
            camera: this.scene.camera,
            relativeCameraPosition: new Vector3(0, 1, -5.75),  // 相對於角色的鏡頭位置
            lookatMeshOffset: new Vector3(0, 1.1, .5),         // 鏡頭看向角色的偏移
            servers: ["wss://summer-afternoon-nipcjeapgq-uc.a.run.app"],
            roomPrefix: "summer",
            inactiveDisconnect: true,
            initialData: { seed: this.seed },
            customAttribUpdate: (obj, data, idx, attrib, value) => {
                this.mesh.geometry.attributes.instanceSeed.setX(idx, obj.userData.seed);
            }
        });

        // 每幀更新角色
        this.scene.beforeRenderCbs.push(() => {
            this.mesh.geometry.attributes.instanceSeed.needsUpdate = true;
            this.mesh._update();
            if (this.scene.audioController) {
                this.scene.audioController.updatePlayerPosition(
                    this.mesh._localObject.position.toArray(),
                    this.mesh._localObject.velocityHorizontal,
                    this.mesh._localObject.userData.a === 0
                );
            }
        });

        this.scene.add(this.mesh);
        this.scene.add(this.mesh._controls._circles);
        this.ready.resolve();
        await this.mesh.connected;
    }

    enableControls(e) {
        e ? this.mesh._controls.enable() : this.mesh._controls.disable();
    }

    changeColor() { /* 隨機改變角色顏色 */ }
}

// ========================
// 5. 環境場景 (environmentScene)
// ========================
class environmentScene extends scene {
    constructor(e) {
        super({ follow: true });  // 啟用鏡頭跟隨
        this.mainController = e;
        this.init();
    }

    async init() {
        this.setupCamera();
        this.setupPostProcessing();
        this.audioController = new audioController(this, .25);

        // 載入所有場景元素
        await Promise.all([
            ["characters", characters],
            ["sky", sky], ["terrain", terrain], ["sea", sea],
            ["birds", birds], ["trees", trees], ["bushes", bushes],
            ["lightposts", lightposts], ["palmtrees", palmtrees],
            ["houses", houses], ["warehouses", warehouses],
            ["machines", machines], ["rocks1", rocks1], ["rocks2", rocks2],
            ["parasols", parasols], ["castles", castles], ["grass", grass],
            ["blockers", blockers], ["ufo", ufo], ["alien", alien],
            ["sign", sign], ["cats", cats], ["sloth", sloth],
            ["gossip", gossip]
        ].map(e => {
            this[e[0]] = new e[1](this);
            return this[e[0]].ready;
        }));

        this.setupLights();
        this.sea.mesh.addReflectedObject(this.sky.mesh);
        this.ready.resolve();
    }

    setupCamera() {
        this.camera.shake.set(.08, .08, .02);
        this.camera.shakeSpeed.setScalar(.2);
        this.camera.near = 1;
        this.camera.far = 175;
        this.camera.updateProjectionMatrix();
        if (client.device === "mobile") {
            this.camera.displacement.position.y = 0;
        }
    }

    setupLights() {
        const ambient = new HemisphereLight("#33434f", "#737575", .7);
        this.add(ambient);

        // Cascaded Shadow Map 光源跟隨角色
        const sun = new followCSMLight({
            scene: this,
            positionOffset: new Spherical(100, Math.PI * .2, Math.PI * -1.75),
            forwardOffset: 6,
            castShadow: true,
            shadowMapSize: 2048,
            shadowSize: 12,
            csm: true,
            csmBoundingSphere: this.characters.mesh._collisionPhysics._colliderMesh.geometry.boundingSphere,
            csmNear: 50,
            csmLODLevel: client.oldIphone ? 1 : 3,
            skipCSMMeshes: [this.characters.mesh, this.sky.mesh, this.sea.mesh, this.birds.mesh]
        });
        sun.shadow.normalBias = uniforms.csmBiases.value.x;
        this.add(sun);
    }

    // 開場動畫
    playIntroAnimation() {
        this.camera.followSphericalZoom = 12;     // 開始時拉遠
        this.camera._update();
        this.camera._spherical.copy(this.camera._sphericalTarget);

        gsapWithCSS.to(this.camera, {
            followSphericalZoom: 0,   // 6秒內推進
            delay: 0,
            ease: "inOut3",
            duration: 6
        });

        this.camera.touchAmount = 0;
        gsapWithCSS.to(this.camera, {
            touchAmount: 1,            // 4秒後啟用觸控
            delay: 4,
            duration: 4
        });

        gsapWithCSS.delayedCall(1.5, () => {
            events.emit("webgl_character_controls_enable", true);
            this.audioController.canPlaySound.resolve();
        });
    }
}

// ========================
// 6. 角色物理運動 (characters$1._update 摘要)
// ========================
// characters$1 是 characterSkinnedMesh 的子類，
// 每幀 _update() 流程:
//
// 1. 取得 controls._update() 輸入向量
// 2. collisionPhysics._update(controls, rotationLerp)
//    - 應用 positionForce * 輸入方向 => acceleration
//    - 速度 *= damp (0.92) 摩擦力
//    - 檢測地面 (isOnFloor, floorDetectInclination: 0.8)
//    - 處理跳躍 (jumpRequested)
//    - 更新位置
// 3. 更新動畫權重 (idle/run/air/bored)
// 4. 同步到遠程客戶端 (WebSocket)
// 5. 插值遠程角色位置 (lerp 0.4, snap if delta > 10)

// 關鍵物理參數:
//   positionForce: 0.005    - 移動力
//   damp: 0.92              - 速度阻尼
//   radiusPercentage: 0.2   - 碰撞半徑比例
//   floorDetectInclination: 0.8 - 地面檢測角度

// 遠程角色插值:
//   _positionCharLerp: 0.4  - 位置插值
//   _rotationCharLerp: 0.4  - 旋轉插值(slerp)
//   _animationCharLerp: 0.1 - 動畫混合
//   _remoteCharDamp: 0.625  - 遠程速度摩擦力
//   _positionDeltaLimitSnap: 10 - 超過此值直接快照
