var searchField = document.getElementById("search-field");

searchField.addEventListener("input", async (e) => {
    const query = e.target.value;
    
    console.log(e.target.value);
    
    var projectsJson = await loadJSON("../json/projects.json");
    var certificatesJson = await loadJSON("../html/apps/certificates/certificates.json");
    var educationJson = await loadJSON("../html/apps/educational-attainment/education.json");
    var eventsJson = await loadJSON("../html/apps/events/events.json");
    var skillsJson = await loadJSON("../html/apps/skills/skills.json");

    console.log(projectsJson);
    console.log(certificatesJson);
    console.log(educationJson);
    console.log(eventsJson);
    console.log(skillsJson);

    var searchProjects = searchProjects(projectsJson, query);

    console.log(searchProjects);
    
    function searchProjects(projectsJson, query){
        projects = (projectsJson.item || projectsJson.items || []).filter(item => !item.hidden);

        var results = projects.filter(p =>
            p.id === query ||
            p.category.includes(query) || 
            p.title.includes(query) ||
            p.description.toString().includes(query)
        );

        return results;
    }
});