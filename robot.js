/*
The code here tries to simulate the working of a parcel delivery robot
that delivers and picks up parcels in a village interconnected by roads
*/


/* 
    The roads form a graph which is a collection of points in
    the village connected by roads.

*/

const roads = [
    "Alice's House-Bob's House", "Alice's House-Cabin",
    "Alice's House-Post Office", "Bob's House-Town Hall",
    "Daria's House-Ernie's House", "Daria's House-Town Hall",
    "Ernie's House-Grete's House", "Grete's House-Farm",
    "Grete's House-Shop","Marketplace-Post Office",
    "Marketplace-Town Hall",
];

/*Given an array of edges buildGraph returns a map object
that for each node/point in the village returns an array 
of connected nodes/points
*/

function buildGraph (edges) {
    let graph = Object.create(null);
    function addEdge (from, to) {
        if(from in graph){
            graph[from].push(to)
        } else {
            graph[from] = [to]
        }
    }
    for(let [to, from] of edges.map(r => r.split("-"))){
        addEdge(from, to)
        addEdge(to, from)
    }
    return graph;
}

console.log(buildGraph(roads));

/*

{
  "Bob's House": [ "Alice's House", 'Town Hall' ],
  "Alice's House": [ "Bob's House", 'Cabin', 'Post Office' ],
  Cabin: [ "Alice's House" ],
  'Post Office': [ "Alice's House", 'Marketplace' ],
  'Town Hall': [ "Bob's House", "Daria's House", 'Marketplace' ],
  "Ernie's House": [ "Daria's House", "Grete's House" ],
  "Daria's House": [ "Ernie's House", 'Town Hall' ],
  "Grete's House": [ "Ernie's House", 'Farm', 'Shop' ],
  Farm: [ "Grete's House" ],
  Shop: [ "Grete's House" ],
  Marketplace: [ 'Post Office', 'Town Hall' ]
}

*/


/*
    After building our graph which is an object with
    props that r nodes holding arrays of connected nodes
    We will condense our village's state to the minimal set of 
    values that define it. 

    There's the robot current location, and the collection of undelivered parcels
    each of which has a current location and a destination address
    We'll make it that we wont change this state when the robot moves,
    but rather we'll compute a new state for the situation after the move
*/

const roadGraph = buildGraph(roads);

class VillageState {
    constructor(place, parcels){
        this.place = place;
        this.parcels = parcels
    }

    move(destination){
        if(!roadGraph[this.place].includes(destination)){
            console.log('returned this', `cannot reach ${destination} from ${this.place}`);
            return this
        } else {
            //this call to map does the moving
            let parcels = this.parcels.map( p => {
                //the parcels that are already for the current destination are dropped
               if(p.place != this.place) return p;
               //After dropping, new parcels are created at the moved to destination
               return {place: destination, address: p.address}
               //after arrival we filter out the parcels addressed to the destination
            }).filter(p => p.place != p.address)
            //After moving and delivering, we return a new village state
            return new VillageState(destination, parcels)
        }
    }

}

let first = new VillageState(
    "Post Office",
    [{place: "Post Office", address: "Alice's House"}]
);

let next = first.move("Alice's House")
console.log(next.place);//Expect : Alice's House
console.log(first.place);//Expect: Post office
console.log(next.parcels);//Expect: empty array

//SIMULATION
/*
    What our robot needs to 'solve' a given state, is to visit every location
    that has a parcel and also visiting every location that has a parcel addressed to 
    it and delivering, but only after picking up the parcel
*/

//STRATEGY 1 /*Make the robot move in a random direction, and then with a great
// likelyhood its going to run onto all the parcels and drop them at their destination*/

function randomPick (array){
    const randomIndex = Math.floor(Math.random() * array.length);
    return array[randomIndex]
}

//This function is the next destination picker
function randomRobot (state, memory) {
    return { direction: randomPick(roadGraph[state.place]) }
}

/*
    To put our robot to work we'll first need to create a new
    state with some few parcels, We'll use a static method to do
    this. The only advantage that we get here by using a static
    method, is that we can be able to create an instance of our
    class without having prior instantiation using the new keyword
*/

VillageState.random = function (parcelCount = 5){
    let parcels = [];
    for(let i = 0; i < parcelCount; i++){
        let address = randomPick(Object.keys(roadGraph));
        let place;
        do {
            place = randomPick(Object.keys(roadGraph));
        } while (place == address);
        parcels.push({place, address})
    }
    return new VillageState("Post Office", parcels);
}

/*Here the first param helps us get a current location of the robot and a few parcels,
while the second one picks where the robot moves. Since mostly we would want our robot to
remember things, so that it can make and execute plans, we pass a third param which is its memory
that will be given back to it, the next time its called*/
async function runRobot (state, robot, memory) {
    for(let turns = 0; ; turns++){
        if(state.parcels.length == 0){
            console.log(`Done in ${turns} turns`);
            break;
        }
        console.log(state.parcels.length)
        //Here the robot takes its current location
        //and decides where to move next
        let action = robot(state, memory);
        //when the robot moves, a new state is created(remember the move method)
        state = state.move(action.direction);
        memory = action.memory;
        console.log(`moved to ${action.direction}`)
        await new Promise((resolve, reject) => {
            setTimeout(()=>{
                resolve()
            }, 500)
        })
    }
}

/*
    Congratulations you just created a robot brain. This robot doesnt do 
    any planning but just relies on picking random locations (without memory logic) to 
    complete the delivery
*/

//runRobot(VillageState.random(), randomRobot)

/* 
    Now its time to improve our robot, The robot takes many turns to complete all the 
    picking up and delivery of parcels because its not planning ahead very well.
    If we can find one route that covers the entire village, we can make the robot 
    go through the route twice at which point it is guaranteed to be done with picking
    and delivering.
*/

//Below is one such route; complete passing through each point/place in the village

/*NB: The route provided in the book eloquent.js is not correct, its not possible to reach the 
marketplace directly from the farm, which doesnt fit in our logic
 */

const mailRoute = [
    "Alice's House", "Cabin", "Alice's House", "Bob's House",
    "Town Hall", "Daria's House", "Ernie's House",
    "Grete's House", "Shop", "Grete's House", "Farm",  "Grete's House", "Ernie's House", "Daria's House",
     'Town Hall', 'Marketplace', "Post Office"
];

/*
    To implement a route following robot, we'll need to make use of robot memory.
    The robot keeps the rest of its route in memory and drops the first element on
    every turn.
*/

/*
    although the route robot does not rely on the state to make random decisions on
    where to move, we still pass the state as the first param, so that we reuse the pre
    previous runRobot function.
*/

function routeRobot(state, memory) {
    if (memory.length == 0) {
        memory = mailRoute;
    }
    return {direction: memory[0], memory: memory.slice(1)};
}

runRobot(VillageState.random(15), routeRobot, mailRoute);

/* 
    MORE IMPROVEMENT: A PATH FINDING ROBOT 

    Still, one wouldn't really consider blindly following a fixed route 
    intelligent behaviour for our robot. Our robot could do much better if
    it adjusted its behaviour to the actual work that needs to be done, which
    would involve deliberate movement toward a parcel collection point and a 
    parcel delivery point.

*/

