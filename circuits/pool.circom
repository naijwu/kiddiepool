// NOTE: `pragma ...` were removed from all includes below

include "./circomlib/circuits/poseidon.circom";

/**

The circuit is the magic of zkSNARK. The user will
create a proof P using this circuit C and private 
info. Assuming a  well-written circuit, the user 
having created the proof in and of itself means they 
are valid (that's to say, you couldn't have made a 
proof with invaild inputs in the first place--the
constraints prevent that).

Proof P is basically a complex math equation
(expression?) that equals to some valid value, given 
the inputs. That is the "correctness" of proof P.

The verifier will then "verify" P, which means the 
verifier ensures that the proof was constructed
correctly. This verification will require public 
inputs that can either just exist globally and/or,
as in our case, also given by the prover (prover 
will give the verifier a hashed nullified value)

Where the zero-knowledge component works:

When verifying, the verifier only receives a 
hash of the prover's nullifier, as well as 
uses the publicly available Merkle root. 

Why use a nullifier:

Nullifier can be used as a flag to ensure that
a proof can only be "used" once. We would keep track
of all nullifiers (specifically their hashes) that 
have been used. We care about this because our users 
would use the proofs whenever they want to withdraw--
we want withdrawals to only happen once.

**/

template Pool(levels) {
    // Public inputs
    signal input root;
    signal input nullifierHash;
    signal input recipient; 

    // Witness/private inputs 
    signal input nullifier;
    signal input secret;
    signal input pathElements[levels]; // Merkle siblings from bottom to top
    signal input pathIndices[levels];  // 0 if current is left, 1 if right

    // constants as signals
    signal zero; zero <== 0;
    signal one;  one <== 1;

    // Compute leaf
    component leafHash = Poseidon(2);
    leafHash.inputs[0] <== nullifier;
    leafHash.inputs[1] <== secret;
    signal leaf;
    leaf <== leafHash.out;

    signal cur;
    cur <== leaf;

    component H[levels];
    for (var i = 0; i < levels; i++) {
        // Ensure pathIndices[i] is 0 or 1
        pathIndices[i] * (pathIndices[i] - 1) === 0;

        signal left;
        signal right;

        left  <== cur * (1 - pathIndices[i]) + pathElements[i] * pathIndices[i];
        right <== pathElements[i] * (1 - pathIndices[i]) + cur * pathIndices[i];

        H[i] = Poseidon(2);
        H[i].inputs[0] <== left;
        H[i].inputs[1] <== right;

        cur <== H[i].out;
    }

    // Constraint 1: Merkle root
    cur === root;

    // Constraint 2: Nullifier hash matches
    component nh = Poseidon(1);
    nh.inputs[0] <== nullifier;
    nh.out === nullifierHash;
}

component main = Pool(20); // level = 20: ~1 million leaves
