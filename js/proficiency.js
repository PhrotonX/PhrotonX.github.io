const Proficiency = Object.freeze({
    NotMeasured: 0,
    QuiteFamiliar: 1,
    Familiar: 2,
    MoreFamiliar: 3,
    QuiteKnowledgeable: 4,
    Knowledgeable: 5,
    MoreKnowledgeable: 6,
    QuiteProficient: 7,
    Proficient: 8,
    MoreProficient: 9,
    Mastered: 10,
});

export function getProficiencyName(profNo) {
    const level = Number(profNo);
    for(const profName in Proficiency){
        if(Object.prototype.hasOwnProperty.call(Proficiency, profName) && Proficiency[profName] === level){
            const label = profName.replace(/([a-z])([A-Z])/g, "$1 $2");
            return `${level} - ${label}`;
        }
    }

    return "Error retrieving proficiency level name for " + profNo;
}