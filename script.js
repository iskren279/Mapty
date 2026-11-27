'use strict';

///////////////////////////////////////
// WORKOUT CLASSES

class Workout {
  date = new Date();
  id = (Date.now() + '').slice(-10);
  clicks = 0;

  constructor(coords, distance, duration) {
    this.coords = coords;
    this.distance = distance;
    this.duration = duration;
  }

  _setDescription() {
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];

    this.description = `${this.type[0].toUpperCase()}${this.type.slice(1)} on ${
      months[this.date.getMonth()]
    } ${this.date.getDate()}`;
  }

  click() {
    this.clicks++;
  }
}

class Running extends Workout {
  type = 'running';

  constructor(coords, distance, duration, cadence) {
    super(coords, distance, duration);
    this.cadence = cadence;
    this.calcPace();
    this._setDescription();
  }

  calcPace() {
    this.pace = this.duration / this.distance;
    return this.pace;
  }
}

class Cycling extends Workout {
  type = 'cycling';

  constructor(coords, distance, duration, elevationGain) {
    super(coords, distance, duration);
    this.elevationGain = elevationGain;
    this.calcSpeed();
    this._setDescription();
  }

  calcSpeed() {
    this.speed = this.distance / (this.duration / 60);
    return this.speed;
  }
}

///////////////////////////////////////
// APPLICATION ELEMENTS

const form = document.querySelector('.form');
const containerWorkouts = document.querySelector('.workouts');
const inputType = document.querySelector('.form__input--type');
const inputDistance = document.querySelector('.form__input--distance');
const inputDuration = document.querySelector('.form__input--duration');
const inputCadence = document.querySelector('.form__input--cadence');
const inputElevation = document.querySelector('.form__input--elevation');

///////////////////////////////////////
// APPLICATION

class App {
  #map;
  #mapZoomLevel = 13;
  #mapEvent;
  #workouts = [];

  // Default location: Auckland, New Zealand
  #defaultCoords = [-36.8485, 174.7633];

  constructor() {
    this._getLocalStorage();
    this._getPosition();

    form.addEventListener('submit', this._newWorkout.bind(this));

    inputType.addEventListener('change', this._toggleElevationField);

    containerWorkouts.addEventListener('click', this._moveToPopup.bind(this));
  }

  ///////////////////////////////////////
  // GET USER POSITION

  _getPosition() {
    if (!navigator.geolocation) {
      console.warn('Geolocation is not supported by this browser.');
      this._loadMapWithDefaultLocation();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      this._loadMap.bind(this),
      error => {
        console.warn('Geolocation error:', error.message);
        this._loadMapWithDefaultLocation();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  }

  ///////////////////////////////////////
  // LOAD DEFAULT LOCATION

  _loadMapWithDefaultLocation() {
    this._loadMap({
      coords: {
        latitude: this.#defaultCoords[0],
        longitude: this.#defaultCoords[1],
      },
    });
  }

  ///////////////////////////////////////
  // LOAD MAP

  _loadMap(position) {
    const { latitude, longitude } = position.coords;
    const coords = [latitude, longitude];

    // Initialise Leaflet map
    this.#map = L.map('map').setView(coords, this.#mapZoomLevel);

    // OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(this.#map);

    // Handle map clicks
    this.#map.on('click', this._showForm.bind(this));

    // Render previously saved workout markers
    this.#workouts.forEach(work => {
      this._renderWorkoutMarker(work);
    });
  }

  ///////////////////////////////////////
  // SHOW FORM

  _showForm(mapE) {
    this.#mapEvent = mapE;

    form.classList.remove('hidden');
    inputDistance.focus();
  }

  ///////////////////////////////////////
  // HIDE FORM

  _hideForm() {
    inputDistance.value =
      inputDuration.value =
      inputCadence.value =
      inputElevation.value =
        '';

    form.style.display = 'none';
    form.classList.add('hidden');

    setTimeout(() => {
      form.style.display = 'grid';
    }, 1000);
  }

  ///////////////////////////////////////
  // TOGGLE FORM FIELDS

  _toggleElevationField() {
    inputElevation.closest('.form__row').classList.toggle('form__row--hidden');

    inputCadence.closest('.form__row').classList.toggle('form__row--hidden');
  }

  ///////////////////////////////////////
  // CREATE NEW WORKOUT

  _newWorkout(e) {
    e.preventDefault();

    if (!this.#mapEvent) {
      alert('Please click on the map to select a workout location.');
      return;
    }

    const validInputs = (...inputs) =>
      inputs.every(inp => Number.isFinite(inp));

    const allPositive = (...inputs) => inputs.every(inp => inp > 0);

    const type = inputType.value;
    const distance = +inputDistance.value;
    const duration = +inputDuration.value;

    const { lat, lng } = this.#mapEvent.latlng;

    let workout;

    // RUNNING
    if (type === 'running') {
      const cadence = +inputCadence.value;

      if (
        !validInputs(distance, duration, cadence) ||
        !allPositive(distance, duration, cadence)
      ) {
        alert('Inputs have to be positive numbers!');
        return;
      }

      workout = new Running([lat, lng], distance, duration, cadence);
    }

    // CYCLING
    if (type === 'cycling') {
      const elevation = +inputElevation.value;

      if (
        !validInputs(distance, duration, elevation) ||
        !allPositive(distance, duration)
      ) {
        alert('Inputs have to be positive numbers!');
        return;
      }

      workout = new Cycling([lat, lng], distance, duration, elevation);
    }

    // ADD WORKOUT
    this.#workouts.push(workout);

    // RENDER MARKER
    this._renderWorkoutMarker(workout);

    // RENDER WORKOUT LIST
    this._renderWorkout(workout);

    // HIDE FORM
    this._hideForm();

    // SAVE TO LOCAL STORAGE
    this._setLocalStorage();
  }

  ///////////////////////////////////////
  // RENDER MAP MARKER

  _renderWorkoutMarker(workout) {
    if (!this.#map) return;

    L.marker(workout.coords)
      .addTo(this.#map)
      .bindPopup(
        L.popup({
          maxWidth: 250,
          minWidth: 100,
          autoClose: false,
          closeOnClick: false,
          className: `${workout.type}-popup`,
        }),
      )
      .setPopupContent(
        `${workout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'} ${workout.description}`,
      )
      .openPopup();
  }

  ///////////////////////////////////////
  // RENDER WORKOUT LIST

  _renderWorkout(workout) {
    let html = `
      <li class="workout workout--${workout.type}" data-id="${workout.id}">
        <h2 class="workout__title">${workout.description}</h2>

        <div class="workout__details">
          <span class="workout__icon">${
            workout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'
          }</span>
          <span class="workout__value">${workout.distance}</span>
          <span class="workout__unit">km</span>
        </div>

        <div class="workout__details">
          <span class="workout__icon">⏱</span>
          <span class="workout__value">${workout.duration}</span>
          <span class="workout__unit">min</span>
        </div>
    `;

    if (workout.type === 'running') {
      html += `
        <div class="workout__details">
          <span class="workout__icon">⚡️</span>
          <span class="workout__value">${workout.pace.toFixed(1)}</span>
          <span class="workout__unit">min/km</span>
        </div>

        <div class="workout__details">
          <span class="workout__icon">🦶🏼</span>
          <span class="workout__value">${workout.cadence}</span>
          <span class="workout__unit">spm</span>
        </div>
      </li>
      `;
    }

    if (workout.type === 'cycling') {
      html += `
        <div class="workout__details">
          <span class="workout__icon">⚡️</span>
          <span class="workout__value">${workout.speed.toFixed(1)}</span>
          <span class="workout__unit">km/h</span>
        </div>

        <div class="workout__details">
          <span class="workout__icon">⛰</span>
          <span class="workout__value">${workout.elevationGain}</span>
          <span class="workout__unit">m</span>
        </div>
      </li>
      `;
    }

    containerWorkouts.insertAdjacentHTML('beforeend', html);
  }

  ///////////////////////////////////////
  // MOVE MAP TO WORKOUT

  _moveToPopup(e) {
    if (!this.#map) return;

    const workoutEl = e.target.closest('.workout');

    if (!workoutEl) return;

    const workout = this.#workouts.find(
      work => work.id === workoutEl.dataset.id,
    );

    if (!workout) return;

    this.#map.setView(workout.coords, this.#mapZoomLevel, {
      animate: true,
      pan: {
        duration: 1,
      },
    });
  }

  ///////////////////////////////////////
  // SAVE WORKOUTS

  _setLocalStorage() {
    localStorage.setItem('workouts', JSON.stringify(this.#workouts));
  }

  ///////////////////////////////////////
  // GET WORKOUTS FROM LOCAL STORAGE

  _getLocalStorage() {
    try {
      const data = JSON.parse(localStorage.getItem('workouts'));

      if (!data) return;

      this.#workouts = data
        .map(work => {
          if (work.type === 'running') {
            const workout = new Running(
              work.coords,
              work.distance,
              work.duration,
              work.cadence,
            );

            workout.id = work.id;
            workout.date = new Date(work.date);
            workout.clicks = work.clicks || 0;

            return workout;
          }

          if (work.type === 'cycling') {
            const workout = new Cycling(
              work.coords,
              work.distance,
              work.duration,
              work.elevationGain,
            );

            workout.id = work.id;
            workout.date = new Date(work.date);
            workout.clicks = work.clicks || 0;

            return workout;
          }

          return null;
        })
        .filter(Boolean);

      this.#workouts.forEach(work => {
        this._renderWorkout(work);
      });
    } catch (error) {
      console.error('Could not load saved workouts:', error);
      this.#workouts = [];
    }
  }

  ///////////////////////////////////////
  // RESET APPLICATION

  reset() {
    localStorage.removeItem('workouts');
    location.reload();
  }
}

///////////////////////////////////////
// START APPLICATION

const app = new App();
