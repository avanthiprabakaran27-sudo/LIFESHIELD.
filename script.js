/* =========================================
   LIFESHIELD - EMERGENCY FRONTEND
   FINAL AUTHENTICATED API VERSION
   ========================================= */


/* =========================================
   API CONFIGURATION
========================================= */

const API_BASE = "http://127.0.0.1:5000/api";

/* =========================================
   AUTHENTICATION STATE
========================================= */

let currentToken =
    localStorage.getItem("lifeshield_token");

let currentUser = null;


/* =========================================
   ELEMENTS
========================================= */

const sosButton =
    document.getElementById("sosButton");

const sosMainButton =
    document.getElementById("sosMainButton");

const voiceButton =
    document.getElementById("voiceButton");

const voiceStatus =
    document.getElementById("voiceStatus");

const describeButton =
    document.getElementById("describeButton");

const manualButton =
    document.getElementById("manualButton");

const locationButton =
    document.getElementById("locationButton");

const locationText =
    document.getElementById("locationText");

const quickButtons =
    document.querySelectorAll(".quick-btn");


/* =========================================
   AUTH ELEMENTS
========================================= */

const authModal =
    document.getElementById("authModal");

const loginNavButton =
    document.getElementById("loginNavButton");

const closeAuth =
    document.getElementById("closeAuth");

const loginForm =
    document.getElementById("loginForm");

const registerForm =
    document.getElementById("registerForm");

const showLoginButton =
    document.getElementById("showLogin");

const showRegisterButton =
    document.getElementById("showRegister");

const authTitle =
    document.getElementById("authTitle");

const authSubtitle =
    document.getElementById("authSubtitle");

const authMessage =
    document.getElementById("authMessage");


/* =========================================
   LOCATION
========================================= */

let currentLocation = {
    latitude: null,
    longitude: null
};


/* =========================================
   GET USER LOCATION
========================================= */

function getUserLocation() {

    return new Promise((resolve) => {

        if (!navigator.geolocation) {

            if (locationText) {

                locationText.textContent =
                    "Location unavailable.";

            }

            resolve({
                latitude: null,
                longitude: null
            });

            return;
        }


        if (locationText) {

            locationText.textContent =
                "📍 Detecting location...";

        }


        navigator.geolocation.getCurrentPosition(

            function (position) {

                currentLocation.latitude =
                    position.coords.latitude;

                currentLocation.longitude =
                    position.coords.longitude;


                if (locationText) {

                    locationText.textContent =
                        `${position.coords.latitude.toFixed(5)}, ` +
                        `${position.coords.longitude.toFixed(5)}`;

                }


                resolve(currentLocation);

            },


            function (error) {

                console.log(
                    "Location unavailable:",
                    error.message
                );


                if (locationText) {

                    locationText.textContent =
                        "Location unavailable. You can enter it manually.";

                }


                resolve({

                    latitude: null,

                    longitude: null

                });

            },


            {

                enableHighAccuracy: true,

                timeout: 10000,

                maximumAge: 0

            }

        );

    });

}


/* =========================================
   LOCATION BUTTON
========================================= */

if (locationButton) {

    locationButton.addEventListener(

        "click",

        async function () {

            await getUserLocation();

        }

    );

}


/* =========================================
   UPDATE LOGIN BUTTON
========================================= */

function updateLoginButton() {

    if (!loginNavButton) {
        return;
    }


    if (currentToken) {

        loginNavButton.textContent =
            "Account";

    } else {

        loginNavButton.textContent =
            "Login";

    }

}


/* =========================================
   REQUIRE LOGIN
========================================= */

function requireLogin() {

    if (currentToken) {

        return true;

    }


    alert(

        "🔐 Please login to LifeShield first.\n\n" +

        "Your emergency request must be linked to your account."

    );


    if (authModal) {

        authModal.classList.add("active");

    }


    showLoginForm();


    return false;

}


/* =========================================
   CREATE EMERGENCY
   AUTHENTICATED VERSION
========================================= */

async function createEmergency({

    emergencyType,

    description,

    severity = "high",

    requiredService = "Emergency Assistance"

}) {

    /* =========================================
       CHECK LOGIN
    ========================================= */

    if (!currentToken) {

        throw new Error(
            "Please login to LifeShield first."
        );

    }


    try {

        /* =========================================
           GET LOCATION
        ========================================= */

        const location =
            await getUserLocation();


        /* =========================================
           SEND REQUEST
        ========================================= */

        const response =
            await fetch(

                `${API_BASE}/emergencies`,

                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/json",

                        "Authorization":
                            `Bearer ${currentToken}`

                    },

                    body: JSON.stringify({

                        emergency_type:
                            emergencyType,

                        description:
                            description,

                        severity:
                            severity,

                        required_service:
                            requiredService,

                        latitude:
                            location.latitude,

                        longitude:
                            location.longitude,

                        location_text:

                            location.latitude !== null &&
                            location.longitude !== null

                                ? `${location.latitude}, ${location.longitude}`

                                : "Location unavailable"

                    })

                }

            );


        /* =========================================
           READ RESPONSE
        ========================================= */

        const result =
            await response.json();


        /* =========================================
           HANDLE AUTH ERROR
        ========================================= */

        if (response.status === 401) {

            localStorage.removeItem(
                "lifeshield_token"
            );

            currentToken = null;

            currentUser = null;

            updateLoginButton();


            throw new Error(
                "Your login session has expired. Please login again."
            );

        }


        /* =========================================
           HANDLE OTHER ERRORS
        ========================================= */

        if (!response.ok) {

            throw new Error(

                result.message ||

                result.error ||

                "Emergency request failed."

            );

        }


        /* =========================================
           SUCCESS
        ========================================= */

        console.log(
            "Emergency successfully created:",
            result
        );


        return result;


    } catch (error) {

        console.error(
            "Emergency API Error:",
            error
        );

        throw error;

    }

}


/* =========================================
   SOS
========================================= */

async function activateSOS() {


    /* =========================================
       CHECK LOGIN FIRST
    ========================================= */

    if (!requireLogin()) {

        return;

    }


    /* =========================================
       CONFIRM SOS
    ========================================= */

    const confirmed = confirm(

        "🆘 ACTIVATE EMERGENCY SOS?\n\n" +

        "This will create an emergency request."

    );


    if (!confirmed) {

        return;

    }


    try {

        /* =========================================
           DISABLE BUTTONS
        ========================================= */

        if (sosMainButton) {

            sosMainButton.disabled =
                true;

        }


        if (sosButton) {

            sosButton.disabled =
                true;

        }


        /* =========================================
           CREATE EMERGENCY
        ========================================= */

        const result =
            await createEmergency({

                emergencyType:
                    "GENERAL EMERGENCY",

                description:
                    "SOS activated by user.",

                severity:
                    "critical",

                requiredService:
                    "Emergency Assistance"

            });


        const emergency =
            result?.data?.emergency;


        if (!emergency) {

            throw new Error(
                "Emergency was created but server response was incomplete."
            );

        }


        /* =========================================
           SUCCESS MESSAGE
        ========================================= */

        alert(

            "🆘 SOS ACTIVATED\n\n" +

            "Emergency request created successfully.\n\n" +

            "Request ID: #" +

            emergency.id +

            "\n\n" +

            "Status: " +

            emergency.status

        );


        console.log(
            "Emergency created:",
            emergency
        );


    } catch (error) {

        console.error(
            "SOS error:",
            error
        );


        alert(

            "❌ Emergency request failed.\n\n" +

            error.message

        );

    } finally {

        if (sosMainButton) {

            sosMainButton.disabled =
                false;

        }


        if (sosButton) {

            sosButton.disabled =
                false;

        }

    }

}


/* =========================================
   SOS BUTTONS
========================================= */

if (sosButton) {

    sosButton.addEventListener(

        "click",

        activateSOS

    );

}


if (sosMainButton) {

    sosMainButton.addEventListener(

        "click",

        activateSOS

    );

}


/* =========================================
   QUICK EMERGENCY
========================================= */

async function handleQuickEmergency(button) {


    if (!requireLogin()) {

        return;

    }


    const emergencyType =
        button.dataset.type;


    console.log(
        "Emergency Type:",
        emergencyType
    );


    /* =========================================
       VISUAL SELECTION
    ========================================= */

    quickButtons.forEach(

        function (item) {

            item.classList.remove(
                "selected"
            );

        }

    );


    button.classList.add(
        "selected"
    );


    /* =========================================
       DEFAULT SERVICE
    ========================================= */

    let requiredService =
        "Emergency Assistance";


    let severity =
        "high";


    /* =========================================
       MEDICAL
    ========================================= */

    if (

        emergencyType.includes("Medical") ||

        emergencyType.includes("Breathing") ||

        emergencyType.includes("Injury")

    ) {

        requiredService =
            "Medical / Ambulance";

        severity =
            "high";

    }


    /* =========================================
       FIRE
    ========================================= */

    if (

        emergencyType.includes("Fire")

    ) {

        requiredService =
            "Fire & Rescue";

        severity =
            "critical";

    }


    /* =========================================
       POLICE
    ========================================= */

    if (

        emergencyType.includes("Police")

    ) {

        requiredService =
            "Police";

        severity =
            "high";

    }


    try {

        const result =
            await createEmergency({

                emergencyType:
                    emergencyType,

                description:
                    `${emergencyType} selected by user.`,

                severity:
                    severity,

                requiredService:
                    requiredService

            });


        const emergency =
            result?.data?.emergency;


        if (!emergency) {

            throw new Error(
                "Emergency response was incomplete."
            );

        }


        alert(

            "🚨 EMERGENCY REQUEST CREATED\n\n" +

            "Type: " +

            emergency.emergency_type +

            "\n\n" +

            "Service: " +

            emergency.required_service +

            "\n\n" +

            "Request ID: #" +

            emergency.id

        );


        console.log(
            "Quick emergency:",
            emergency
        );


    } catch (error) {

        console.error(
            "Quick emergency error:",
            error
        );


        alert(

            "❌ Unable to create emergency.\n\n" +

            error.message

        );

    }

}


/* =========================================
   QUICK BUTTON LISTENERS
========================================= */

quickButtons.forEach(

    function (button) {

        button.addEventListener(

            "click",

            function () {

                handleQuickEmergency(
                    button
                );

            }

        );

    }

);


/* =========================================
   VOICE EMERGENCY
========================================= */

let recognition = null;


const SpeechRecognition =

    window.SpeechRecognition ||

    window.webkitSpeechRecognition;


if (SpeechRecognition) {


    recognition =
        new SpeechRecognition();


    recognition.lang =
        "en-IN";


    recognition.continuous =
        false;


    recognition.interimResults =
        false;


    /* =========================================
       VOICE START
    ========================================= */

    recognition.onstart =
        function () {

            if (voiceStatus) {

                voiceStatus.textContent =
                    "🎙️ Listening... Speak your emergency.";

            }


            if (voiceButton) {

                voiceButton.textContent =
                    "🔴 Listening...";

            }

        };


    /* =========================================
       VOICE RESULT
    ========================================= */

    recognition.onresult =
        async function (event) {


            const spokenText =

                event.results[0][0]
                    .transcript;


            console.log(
                "Voice emergency:",
                spokenText
            );


            if (voiceStatus) {

                voiceStatus.textContent =
                    `You said: "${spokenText}"`;

            }


            if (!requireLogin()) {

                return;

            }


            try {

                /* =========================================
                   ANALYZE VOICE
                ========================================= */

                const response =
                    await fetch(

                        `${API_BASE}/emergencies/analyze`,

                        {

                            method: "POST",

                            headers: {

                                "Content-Type":
                                    "application/json"

                            },

                            body: JSON.stringify({

                                text:
                                    spokenText

                            })

                        }

                    );


                const result =
                    await response.json();


                if (!response.ok) {

                    throw new Error(

                        result.message ||

                        result.error ||

                        "Emergency analysis failed."

                    );

                }


                const analysis =
                    result.data;


                /* =========================================
                   CREATE EMERGENCY
                ========================================= */

                const emergencyResult =
                    await createEmergency({

                        emergencyType:
                            analysis.category,

                        description:
                            spokenText,

                        severity:
                            analysis.severity,

                        requiredService:
                            analysis.required_service

                    });


                const emergency =
                    emergencyResult?.data?.emergency;


                if (!emergency) {

                    throw new Error(
                        "Emergency response was incomplete."
                    );

                }


                /* =========================================
                   SUCCESS
                ========================================= */

                alert(

                    "🧠 EMERGENCY UNDERSTOOD\n\n" +

                    "You said:\n" +

                    spokenText +

                    "\n\n" +

                    "Category: " +

                    analysis.category +

                    "\n" +

                    "Service: " +

                    analysis.required_service +

                    "\n" +

                    "Severity: " +

                    analysis.severity +

                    "\n\n" +

                    "Request ID: #" +

                    emergency.id

                );


            } catch (error) {

                console.error(

                    "Voice emergency error:",

                    error

                );


                alert(

                    "❌ Unable to process voice emergency.\n\n" +

                    error.message

                );

            }

        };


    /* =========================================
       VOICE END
    ========================================= */

    recognition.onend =
        function () {

            if (voiceButton) {

                voiceButton.textContent =
                    "🎙️ Speak Your Emergency";

            }

        };


    /* =========================================
       VOICE ERROR
    ========================================= */

    recognition.onerror =
        function (event) {

            console.log(
                "Voice error:",
                event.error
            );


            if (voiceStatus) {

                voiceStatus.textContent =
                    "❌ Microphone or voice recognition unavailable.";

            }


            if (voiceButton) {

                voiceButton.textContent =
                    "🎙️ Speak Your Emergency";

            }

        };

}


/* =========================================
   VOICE BUTTON
========================================= */

if (voiceButton) {

    voiceButton.addEventListener(

        "click",

        function () {


            if (!requireLogin()) {

                return;

            }


            if (!recognition) {

                alert(

                    "Voice recognition is not supported in this browser.\n\n" +

                    "Please use Chrome or Edge."

                );

                return;

            }


            try {

                recognition.start();

            } catch (error) {

                console.log(error);

            }

        }

    );

}


/* =========================================
   MANUAL EMERGENCY
========================================= */

async function openManualEmergency() {


    if (!requireLogin()) {

        return;

    }


    const emergency =
        prompt(
            "Describe your emergency:"
        );


    if (!emergency) {

        return;

    }


    try {

        /* =========================================
           ANALYZE MANUAL TEXT
        ========================================= */

        const response =
            await fetch(

                `${API_BASE}/emergencies/analyze`,

                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/json"

                    },

                    body: JSON.stringify({

                        text:
                            emergency

                    })

                }

            );


        const result =
            await response.json();


        if (!response.ok) {

            throw new Error(

                result.message ||

                result.error ||

                "Emergency analysis failed."

            );

        }


        const analysis =
            result.data;


        /* =========================================
           CREATE EMERGENCY
        ========================================= */

        const emergencyResult =
            await createEmergency({

                emergencyType:
                    analysis.category,

                description:
                    emergency,

                severity:
                    analysis.severity,

                requiredService:
                    analysis.required_service

            });


        const savedEmergency =
            emergencyResult?.data?.emergency;


        if (!savedEmergency) {

            throw new Error(
                "Emergency response was incomplete."
            );

        }


        /* =========================================
           SUCCESS
        ========================================= */

        alert(

            "🚨 EMERGENCY REQUEST CREATED\n\n" +

            "Category: " +

            analysis.category +

            "\n\n" +

            "Required Service: " +

            analysis.required_service +

            "\n\n" +

            "Request ID: #" +

            savedEmergency.id

        );


    } catch (error) {

        console.error(

            "Manual emergency error:",

            error

        );


        alert(

            "❌ Unable to create emergency.\n\n" +

            error.message

        );

    }

}


/* =========================================
   MANUAL BUTTONS
========================================= */

if (describeButton) {

    describeButton.addEventListener(

        "click",

        openManualEmergency

    );

}


if (manualButton) {

    manualButton.addEventListener(

        "click",

        openManualEmergency

    );

}


/* =========================================
   AUTH - OPEN LOGIN
========================================= */

loginNavButton?.addEventListener(

    "click",

    function (event) {

        event.preventDefault();


        if (authModal) {

            authModal.classList.add(
                "active"
            );

        }


        showLoginForm();

    }

);


/* =========================================
   CLOSE AUTH
========================================= */

closeAuth?.addEventListener(

    "click",

    function () {

        if (authModal) {

            authModal.classList.remove(
                "active"
            );

        }

    }

);


/* =========================================
   CLOSE AUTH OUTSIDE
========================================= */

authModal?.addEventListener(

    "click",

    function (event) {

        if (
            event.target === authModal
        ) {

            authModal.classList.remove(
                "active"
            );

        }

    }

);


/* =========================================
   SHOW LOGIN FORM
========================================= */

function showLoginForm() {

    if (!loginForm || !registerForm) {
        return;
    }


    loginForm.style.display =
        "block";


    registerForm.style.display =
        "none";


    if (authTitle) {

        authTitle.textContent =
            "Login to LifeShield";

    }


    if (authSubtitle) {

        authSubtitle.textContent =
            "Sign in to activate emergency services.";

    }


    if (authMessage) {

        authMessage.textContent =
            "";

    }

}


/* =========================================
   SHOW REGISTER FORM
========================================= */

function showRegisterForm() {

    if (!loginForm || !registerForm) {
        return;
    }


    loginForm.style.display =
        "none";


    registerForm.style.display =
        "block";


    if (authTitle) {

        authTitle.textContent =
            "Create LifeShield Account";

    }


    if (authSubtitle) {

        authSubtitle.textContent =
            "Create an account for emergency assistance.";

    }


    if (authMessage) {

        authMessage.textContent =
            "";

    }

}


/* =========================================
   AUTH FORM SWITCH
========================================= */

showLoginButton?.addEventListener(

    "click",

    showLoginForm

);


showRegisterButton?.addEventListener(

    "click",

    showRegisterForm

);


/* =========================================
   REGISTER
========================================= */

registerForm?.addEventListener(

    "submit",

    async function (event) {

        event.preventDefault();


        const name =
            document
                .getElementById("registerName")
                .value
                .trim();


        const email =
            document
                .getElementById("registerEmail")
                .value
                .trim();


        const phone =
            document
                .getElementById("registerPhone")
                .value
                .trim();


        const password =
            document
                .getElementById("registerPassword")
                .value;


        if (authMessage) {

            authMessage.textContent =
                "Creating account...";

        }


        try {

            const response =
                await fetch(

                    `${API_BASE}/auth/register`,

                    {

                        method: "POST",

                        headers: {

                            "Content-Type":
                                "application/json"

                        },

                        body: JSON.stringify({

                            name:
                                name,

                            email:
                                email,

                            phone:
                                phone,

                            password:
                                password

                        })

                    }

                );


            const result =
                await response.json();


            if (!response.ok) {

                throw new Error(

                    result.message ||

                    result.error ||

                    "Registration failed."

                );

            }


            const token =

                result?.data?.access_token ||

                result?.data?.token ||

                result?.access_token ||

                result?.token;


            if (token) {

                currentToken =
                    token;


                localStorage.setItem(

                    "lifeshield_token",

                    token

                );


                currentUser =

                    result?.data?.user ||

                    result?.user ||

                    null;


                if (authMessage) {

                    authMessage.textContent =
                        "Account created successfully.";

                }


                updateLoginButton();


                setTimeout(

                    function () {

                        if (authModal) {

                            authModal.classList.remove(
                                "active"
                            );

                        }

                    },

                    800

                );

            } else {

                if (authMessage) {

                    authMessage.textContent =
                        "Account created. Please login.";

                }


                setTimeout(

                    showLoginForm,

                    1000

                );

            }


        } catch (error) {

            console.error(
                "Register error:",
                error
            );


            if (authMessage) {

                authMessage.textContent =
                    error.message ||
                    "Registration failed.";

            }

        }

    }

);


/* =========================================
   LOGIN
========================================= */

loginForm?.addEventListener(

    "submit",

    async function (event) {

        event.preventDefault();


        const email =
            document
                .getElementById("loginEmail")
                .value
                .trim();


        const password =
            document
                .getElementById("loginPassword")
                .value;


        if (authMessage) {

            authMessage.textContent =
                "Logging in...";

        }


        try {

            const response =
                await fetch(

                    `${API_BASE}/auth/login`,

                    {

                        method: "POST",

                        headers: {

                            "Content-Type":
                                "application/json"

                        },

                        body: JSON.stringify({

                            email:
                                email,

                            password:
                                password

                        })

                    }

                );


            const result =
                await response.json();


            if (!response.ok) {

                throw new Error(

                    result.message ||

                    result.error ||

                    "Login failed."

                );

            }


            const token =

                result?.data?.access_token ||

                result?.data?.token ||

                result?.access_token ||

                result?.token;


            if (!token) {

                throw new Error(

                    "Login successful but token was not received."

                );

            }


            currentToken =
                token;


            localStorage.setItem(

                "lifeshield_token",

                token

            );


            currentUser =

                result?.data?.user ||

                result?.user ||

                null;


            if (authMessage) {

                authMessage.textContent =
                    "Login successful ✓";

            }


            updateLoginButton();


            setTimeout(

                function () {

                    if (authModal) {

                        authModal.classList.remove(
                            "active"
                        );

                    }

                },

                700

            );


        } catch (error) {

            console.error(
                "Login error:",
                error
            );


            if (authMessage) {

                authMessage.textContent =
                    error.message ||
                    "Login failed.";

            }

        }

    }

);


/* =========================================
   RESTORE LOGIN SESSION
========================================= */

async function restoreSession() {

    if (!currentToken) {

        updateLoginButton();

        return;

    }


    try {

        const response =
            await fetch(

                `${API_BASE}/auth/me`,

                {

                    method: "GET",

                    headers: {

                        "Authorization":
                            `Bearer ${currentToken}`

                    }

                }

            );


        const result =
            await response.json();


        if (!response.ok) {

            throw new Error(
                "Session expired."
            );

        }


        currentUser =
            result?.data?.user ||

            result?.user ||

            result?.data ||

            null;


        updateLoginButton();


        console.log(
            "LifeShield session restored."
        );


    } catch (error) {

        console.log(
            "Session restore failed:",
            error.message
        );


        localStorage.removeItem(
            "lifeshield_token"
        );


        currentToken = null;

        currentUser = null;


        updateLoginButton();

    }

}


/* =========================================
   PAGE READY
========================================= */

updateLoginButton();

restoreSession();


console.log(
    "🛡️ LifeShield frontend loaded successfully."
);