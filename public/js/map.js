const mapData = JSON.parse(document.getElementById('map-data').textContent);

if (mapData.coordinates) {
    mapboxgl.accessToken = mapData.mapToken;
    const map = new mapboxgl.Map({
        container: 'map',
        style: 'mapbox://styles/mapbox/standard', // Use the standard style for the map
        projection: 'globe', // display the map as a globe
        zoom: 9, // initial zoom level, 0 is the world view, higher values zoom in
        center: mapData.coordinates // center the map on this longitude and latitude
    });

    // build the popup with DOM nodes so the listing title is shown as text, never as HTML
    const popupContent = document.createElement('div');
    const heading = document.createElement('h6');
    heading.textContent = mapData.title;
    const note = document.createElement('p');
    note.textContent = 'Welcome to your Hotel Room! Exact location will be provided after booking.';
    popupContent.append(heading, note);

    new mapboxgl.Marker({ color: 'red' })
        .setLngLat(mapData.coordinates)
        .setPopup(new mapboxgl.Popup({ offset: 25 }).setDOMContent(popupContent))
        .addTo(map);
}
