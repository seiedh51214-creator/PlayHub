import { createUnoGame as createUnoGameV2, unoAction as unoActionV2, unoLegalMoves as unoLegalMovesV2 } from "./uno-engine.js";
// node_modules/chess.js/dist/esm/chess.js
function rootNode(comment) {
  return comment !== null ? { comment, variations: [] } : { variations: [] };
}
function node(move, suffix, nag, comment, variations) {
  const node2 = { move, variations };
  if (suffix) {
    node2.suffix = suffix;
  }
  if (nag) {
    node2.nag = nag;
  }
  if (comment !== null) {
    node2.comment = comment;
  }
  return node2;
}
function lineToTree(...nodes) {
  const [root, ...rest] = nodes;
  let parent = root;
  for (const child of rest) {
    if (child !== null) {
      parent.variations = [child, ...child.variations];
      child.variations = [];
      parent = child;
    }
  }
  return root;
}
function pgn(headers, game) {
  if (game.marker && game.marker.comment) {
    let node2 = game.root;
    while (true) {
      const next = node2.variations[0];
      if (!next) {
        node2.comment = game.marker.comment;
        break;
      }
      node2 = next;
    }
  }
  return {
    headers,
    root: game.root,
    result: (game.marker && game.marker.result) ?? void 0
  };
}
function peg$subclass(child, parent) {
  function C() {
    this.constructor = child;
  }
  C.prototype = parent.prototype;
  child.prototype = new C();
}
function peg$SyntaxError(message, expected, found, location) {
  var self = Error.call(this, message);
  if (Object.setPrototypeOf) {
    Object.setPrototypeOf(self, peg$SyntaxError.prototype);
  }
  self.expected = expected;
  self.found = found;
  self.location = location;
  self.name = "SyntaxError";
  return self;
}
peg$subclass(peg$SyntaxError, Error);
function peg$padEnd(str, targetLength, padString) {
  padString = padString || " ";
  if (str.length > targetLength) {
    return str;
  }
  targetLength -= str.length;
  padString += padString.repeat(targetLength);
  return str + padString.slice(0, targetLength);
}
peg$SyntaxError.prototype.format = function(sources) {
  var str = "Error: " + this.message;
  if (this.location) {
    var src = null;
    var k;
    for (k = 0; k < sources.length; k++) {
      if (sources[k].source === this.location.source) {
        src = sources[k].text.split(/\r\n|\n|\r/g);
        break;
      }
    }
    var s = this.location.start;
    var offset_s = this.location.source && typeof this.location.source.offset === "function" ? this.location.source.offset(s) : s;
    var loc = this.location.source + ":" + offset_s.line + ":" + offset_s.column;
    if (src) {
      var e = this.location.end;
      var filler = peg$padEnd("", offset_s.line.toString().length, " ");
      var line = src[s.line - 1];
      var last = s.line === e.line ? e.column : line.length + 1;
      var hatLen = last - s.column || 1;
      str += "\n --> " + loc + "\n" + filler + " |\n" + offset_s.line + " | " + line + "\n" + filler + " | " + peg$padEnd("", s.column - 1, " ") + peg$padEnd("", hatLen, "^");
    } else {
      str += "\n at " + loc;
    }
  }
  return str;
};
peg$SyntaxError.buildMessage = function(expected, found) {
  var DESCRIBE_EXPECTATION_FNS = {
    literal: function(expectation) {
      return '"' + literalEscape(expectation.text) + '"';
    },
    class: function(expectation) {
      var escapedParts = expectation.parts.map(function(part) {
        return Array.isArray(part) ? classEscape(part[0]) + "-" + classEscape(part[1]) : classEscape(part);
      });
      return "[" + (expectation.inverted ? "^" : "") + escapedParts.join("") + "]";
    },
    any: function() {
      return "any character";
    },
    end: function() {
      return "end of input";
    },
    other: function(expectation) {
      return expectation.description;
    }
  };
  function hex2(ch) {
    return ch.charCodeAt(0).toString(16).toUpperCase();
  }
  function literalEscape(s) {
    return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, function(ch) {
      return "\\x0" + hex2(ch);
    }).replace(/[\x10-\x1F\x7F-\x9F]/g, function(ch) {
      return "\\x" + hex2(ch);
    });
  }
  function classEscape(s) {
    return s.replace(/\\/g, "\\\\").replace(/\]/g, "\\]").replace(/\^/g, "\\^").replace(/-/g, "\\-").replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, function(ch) {
      return "\\x0" + hex2(ch);
    }).replace(/[\x10-\x1F\x7F-\x9F]/g, function(ch) {
      return "\\x" + hex2(ch);
    });
  }
  function describeExpectation(expectation) {
    return DESCRIBE_EXPECTATION_FNS[expectation.type](expectation);
  }
  function describeExpected(expected2) {
    var descriptions = expected2.map(describeExpectation);
    var i, j;
    descriptions.sort();
    if (descriptions.length > 0) {
      for (i = 1, j = 1; i < descriptions.length; i++) {
        if (descriptions[i - 1] !== descriptions[i]) {
          descriptions[j] = descriptions[i];
          j++;
        }
      }
      descriptions.length = j;
    }
    switch (descriptions.length) {
      case 1:
        return descriptions[0];
      case 2:
        return descriptions[0] + " or " + descriptions[1];
      default:
        return descriptions.slice(0, -1).join(", ") + ", or " + descriptions[descriptions.length - 1];
    }
  }
  function describeFound(found2) {
    return found2 ? '"' + literalEscape(found2) + '"' : "end of input";
  }
  return "Expected " + describeExpected(expected) + " but " + describeFound(found) + " found.";
};
function peg$parse(input, options) {
  options = options !== void 0 ? options : {};
  var peg$FAILED = {};
  var peg$source = options.grammarSource;
  var peg$startRuleFunctions = { pgn: peg$parsepgn };
  var peg$startRuleFunction = peg$parsepgn;
  var peg$c0 = "[";
  var peg$c1 = '"';
  var peg$c2 = "]";
  var peg$c3 = ".";
  var peg$c4 = "O-O-O";
  var peg$c5 = "O-O";
  var peg$c6 = "0-0-0";
  var peg$c7 = "0-0";
  var peg$c8 = "$";
  var peg$c9 = "{";
  var peg$c10 = "}";
  var peg$c11 = ";";
  var peg$c12 = "(";
  var peg$c13 = ")";
  var peg$c14 = "1-0";
  var peg$c15 = "0-1";
  var peg$c16 = "1/2-1/2";
  var peg$c17 = "*";
  var peg$r0 = /^[a-zA-Z]/;
  var peg$r1 = /^[^"]/;
  var peg$r2 = /^[0-9]/;
  var peg$r3 = /^[.]/;
  var peg$r4 = /^[a-zA-Z1-8\-=]/;
  var peg$r5 = /^[+#]/;
  var peg$r6 = /^[!?]/;
  var peg$r7 = /^[^}]/;
  var peg$r8 = /^[^\r\n]/;
  var peg$r9 = /^[ \t\r\n]/;
  var peg$e0 = peg$otherExpectation("tag pair");
  var peg$e1 = peg$literalExpectation("[", false);
  var peg$e2 = peg$literalExpectation('"', false);
  var peg$e3 = peg$literalExpectation("]", false);
  var peg$e4 = peg$otherExpectation("tag name");
  var peg$e5 = peg$classExpectation([["a", "z"], ["A", "Z"]], false, false);
  var peg$e6 = peg$otherExpectation("tag value");
  var peg$e7 = peg$classExpectation(['"'], true, false);
  var peg$e8 = peg$otherExpectation("move number");
  var peg$e9 = peg$classExpectation([["0", "9"]], false, false);
  var peg$e10 = peg$literalExpectation(".", false);
  var peg$e11 = peg$classExpectation(["."], false, false);
  var peg$e12 = peg$otherExpectation("standard algebraic notation");
  var peg$e13 = peg$literalExpectation("O-O-O", false);
  var peg$e14 = peg$literalExpectation("O-O", false);
  var peg$e15 = peg$literalExpectation("0-0-0", false);
  var peg$e16 = peg$literalExpectation("0-0", false);
  var peg$e17 = peg$classExpectation([["a", "z"], ["A", "Z"], ["1", "8"], "-", "="], false, false);
  var peg$e18 = peg$classExpectation(["+", "#"], false, false);
  var peg$e19 = peg$otherExpectation("suffix annotation");
  var peg$e20 = peg$classExpectation(["!", "?"], false, false);
  var peg$e21 = peg$otherExpectation("NAG");
  var peg$e22 = peg$literalExpectation("$", false);
  var peg$e23 = peg$otherExpectation("brace comment");
  var peg$e24 = peg$literalExpectation("{", false);
  var peg$e25 = peg$classExpectation(["}"], true, false);
  var peg$e26 = peg$literalExpectation("}", false);
  var peg$e27 = peg$otherExpectation("rest of line comment");
  var peg$e28 = peg$literalExpectation(";", false);
  var peg$e29 = peg$classExpectation(["\r", "\n"], true, false);
  var peg$e30 = peg$otherExpectation("variation");
  var peg$e31 = peg$literalExpectation("(", false);
  var peg$e32 = peg$literalExpectation(")", false);
  var peg$e33 = peg$otherExpectation("game termination marker");
  var peg$e34 = peg$literalExpectation("1-0", false);
  var peg$e35 = peg$literalExpectation("0-1", false);
  var peg$e36 = peg$literalExpectation("1/2-1/2", false);
  var peg$e37 = peg$literalExpectation("*", false);
  var peg$e38 = peg$otherExpectation("whitespace");
  var peg$e39 = peg$classExpectation([" ", "	", "\r", "\n"], false, false);
  var peg$f0 = function(headers, game) {
    return pgn(headers, game);
  };
  var peg$f1 = function(tagPairs) {
    return Object.fromEntries(tagPairs);
  };
  var peg$f2 = function(tagName, tagValue) {
    return [tagName, tagValue];
  };
  var peg$f3 = function(root, marker) {
    return { root, marker };
  };
  var peg$f4 = function(comment, moves) {
    return lineToTree(rootNode(comment), ...moves.flat());
  };
  var peg$f5 = function(san, suffix, nag, comment, variations) {
    return node(san, suffix, nag, comment, variations);
  };
  var peg$f6 = function(nag) {
    return nag;
  };
  var peg$f7 = function(comment) {
    return comment.replace(/[\r\n]+/g, " ");
  };
  var peg$f8 = function(comment) {
    return comment.trim();
  };
  var peg$f9 = function(line) {
    return line;
  };
  var peg$f10 = function(result, comment) {
    return { result, comment };
  };
  var peg$currPos = options.peg$currPos | 0;
  var peg$posDetailsCache = [{ line: 1, column: 1 }];
  var peg$maxFailPos = peg$currPos;
  var peg$maxFailExpected = options.peg$maxFailExpected || [];
  var peg$silentFails = options.peg$silentFails | 0;
  var peg$result;
  if (options.startRule) {
    if (!(options.startRule in peg$startRuleFunctions)) {
      throw new Error(`Can't start parsing from rule "` + options.startRule + '".');
    }
    peg$startRuleFunction = peg$startRuleFunctions[options.startRule];
  }
  function peg$literalExpectation(text, ignoreCase) {
    return { type: "literal", text, ignoreCase };
  }
  function peg$classExpectation(parts, inverted, ignoreCase) {
    return { type: "class", parts, inverted, ignoreCase };
  }
  function peg$endExpectation() {
    return { type: "end" };
  }
  function peg$otherExpectation(description) {
    return { type: "other", description };
  }
  function peg$computePosDetails(pos) {
    var details = peg$posDetailsCache[pos];
    var p;
    if (details) {
      return details;
    } else {
      if (pos >= peg$posDetailsCache.length) {
        p = peg$posDetailsCache.length - 1;
      } else {
        p = pos;
        while (!peg$posDetailsCache[--p]) {
        }
      }
      details = peg$posDetailsCache[p];
      details = {
        line: details.line,
        column: details.column
      };
      while (p < pos) {
        if (input.charCodeAt(p) === 10) {
          details.line++;
          details.column = 1;
        } else {
          details.column++;
        }
        p++;
      }
      peg$posDetailsCache[pos] = details;
      return details;
    }
  }
  function peg$computeLocation(startPos, endPos, offset) {
    var startPosDetails = peg$computePosDetails(startPos);
    var endPosDetails = peg$computePosDetails(endPos);
    var res = {
      source: peg$source,
      start: {
        offset: startPos,
        line: startPosDetails.line,
        column: startPosDetails.column
      },
      end: {
        offset: endPos,
        line: endPosDetails.line,
        column: endPosDetails.column
      }
    };
    return res;
  }
  function peg$fail(expected) {
    if (peg$currPos < peg$maxFailPos) {
      return;
    }
    if (peg$currPos > peg$maxFailPos) {
      peg$maxFailPos = peg$currPos;
      peg$maxFailExpected = [];
    }
    peg$maxFailExpected.push(expected);
  }
  function peg$buildStructuredError(expected, found, location) {
    return new peg$SyntaxError(
      peg$SyntaxError.buildMessage(expected, found),
      expected,
      found,
      location
    );
  }
  function peg$parsepgn() {
    var s0, s1, s2;
    s0 = peg$currPos;
    s1 = peg$parsetagPairSection();
    s2 = peg$parsemoveTextSection();
    s0 = peg$f0(s1, s2);
    return s0;
  }
  function peg$parsetagPairSection() {
    var s0, s1, s2;
    s0 = peg$currPos;
    s1 = [];
    s2 = peg$parsetagPair();
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      s2 = peg$parsetagPair();
    }
    s2 = peg$parse_();
    s0 = peg$f1(s1);
    return s0;
  }
  function peg$parsetagPair() {
    var s0, s2, s4, s6, s7, s8, s10;
    peg$silentFails++;
    s0 = peg$currPos;
    peg$parse_();
    if (input.charCodeAt(peg$currPos) === 91) {
      s2 = peg$c0;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e1);
      }
    }
    if (s2 !== peg$FAILED) {
      peg$parse_();
      s4 = peg$parsetagName();
      if (s4 !== peg$FAILED) {
        peg$parse_();
        if (input.charCodeAt(peg$currPos) === 34) {
          s6 = peg$c1;
          peg$currPos++;
        } else {
          s6 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e2);
          }
        }
        if (s6 !== peg$FAILED) {
          s7 = peg$parsetagValue();
          if (input.charCodeAt(peg$currPos) === 34) {
            s8 = peg$c1;
            peg$currPos++;
          } else {
            s8 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e2);
            }
          }
          if (s8 !== peg$FAILED) {
            peg$parse_();
            if (input.charCodeAt(peg$currPos) === 93) {
              s10 = peg$c2;
              peg$currPos++;
            } else {
              s10 = peg$FAILED;
              if (peg$silentFails === 0) {
                peg$fail(peg$e3);
              }
            }
            if (s10 !== peg$FAILED) {
              s0 = peg$f2(s4, s7);
            } else {
              peg$currPos = s0;
              s0 = peg$FAILED;
            }
          } else {
            peg$currPos = s0;
            s0 = peg$FAILED;
          }
        } else {
          peg$currPos = s0;
          s0 = peg$FAILED;
        }
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      if (peg$silentFails === 0) {
        peg$fail(peg$e0);
      }
    }
    return s0;
  }
  function peg$parsetagName() {
    var s0, s1, s2;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r0.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e5);
      }
    }
    if (s2 !== peg$FAILED) {
      while (s2 !== peg$FAILED) {
        s1.push(s2);
        s2 = input.charAt(peg$currPos);
        if (peg$r0.test(s2)) {
          peg$currPos++;
        } else {
          s2 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e5);
          }
        }
      }
    } else {
      s1 = peg$FAILED;
    }
    if (s1 !== peg$FAILED) {
      s0 = input.substring(s0, peg$currPos);
    } else {
      s0 = s1;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e4);
      }
    }
    return s0;
  }
  function peg$parsetagValue() {
    var s0, s1, s2;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r1.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e7);
      }
    }
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      s2 = input.charAt(peg$currPos);
      if (peg$r1.test(s2)) {
        peg$currPos++;
      } else {
        s2 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e7);
        }
      }
    }
    s0 = input.substring(s0, peg$currPos);
    peg$silentFails--;
    s1 = peg$FAILED;
    if (peg$silentFails === 0) {
      peg$fail(peg$e6);
    }
    return s0;
  }
  function peg$parsemoveTextSection() {
    var s0, s1, s3;
    s0 = peg$currPos;
    s1 = peg$parseline();
    peg$parse_();
    s3 = peg$parsegameTerminationMarker();
    if (s3 === peg$FAILED) {
      s3 = null;
    }
    peg$parse_();
    s0 = peg$f3(s1, s3);
    return s0;
  }
  function peg$parseline() {
    var s0, s1, s2, s3;
    s0 = peg$currPos;
    s1 = peg$parsecomment();
    if (s1 === peg$FAILED) {
      s1 = null;
    }
    s2 = [];
    s3 = peg$parsemove();
    while (s3 !== peg$FAILED) {
      s2.push(s3);
      s3 = peg$parsemove();
    }
    s0 = peg$f4(s1, s2);
    return s0;
  }
  function peg$parsemove() {
    var s0, s4, s5, s6, s7, s8, s9, s10;
    s0 = peg$currPos;
    peg$parse_();
    peg$parsemoveNumber();
    peg$parse_();
    s4 = peg$parsesan();
    if (s4 !== peg$FAILED) {
      s5 = peg$parsesuffixAnnotation();
      if (s5 === peg$FAILED) {
        s5 = null;
      }
      s6 = [];
      s7 = peg$parsenag();
      while (s7 !== peg$FAILED) {
        s6.push(s7);
        s7 = peg$parsenag();
      }
      s7 = peg$parse_();
      s8 = peg$parsecomment();
      if (s8 === peg$FAILED) {
        s8 = null;
      }
      s9 = [];
      s10 = peg$parsevariation();
      while (s10 !== peg$FAILED) {
        s9.push(s10);
        s10 = peg$parsevariation();
      }
      s0 = peg$f5(s4, s5, s6, s8, s9);
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    return s0;
  }
  function peg$parsemoveNumber() {
    var s0, s1, s2, s3, s4, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r2.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e9);
      }
    }
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      s2 = input.charAt(peg$currPos);
      if (peg$r2.test(s2)) {
        peg$currPos++;
      } else {
        s2 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e9);
        }
      }
    }
    if (input.charCodeAt(peg$currPos) === 46) {
      s2 = peg$c3;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e10);
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = peg$parse_();
      s4 = [];
      s5 = input.charAt(peg$currPos);
      if (peg$r3.test(s5)) {
        peg$currPos++;
      } else {
        s5 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e11);
        }
      }
      while (s5 !== peg$FAILED) {
        s4.push(s5);
        s5 = input.charAt(peg$currPos);
        if (peg$r3.test(s5)) {
          peg$currPos++;
        } else {
          s5 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e11);
          }
        }
      }
      s1 = [s1, s2, s3, s4];
      s0 = s1;
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e8);
      }
    }
    return s0;
  }
  function peg$parsesan() {
    var s0, s1, s2, s3, s4, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = peg$currPos;
    if (input.substr(peg$currPos, 5) === peg$c4) {
      s2 = peg$c4;
      peg$currPos += 5;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e13);
      }
    }
    if (s2 === peg$FAILED) {
      if (input.substr(peg$currPos, 3) === peg$c5) {
        s2 = peg$c5;
        peg$currPos += 3;
      } else {
        s2 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e14);
        }
      }
      if (s2 === peg$FAILED) {
        if (input.substr(peg$currPos, 5) === peg$c6) {
          s2 = peg$c6;
          peg$currPos += 5;
        } else {
          s2 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e15);
          }
        }
        if (s2 === peg$FAILED) {
          if (input.substr(peg$currPos, 3) === peg$c7) {
            s2 = peg$c7;
            peg$currPos += 3;
          } else {
            s2 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e16);
            }
          }
          if (s2 === peg$FAILED) {
            s2 = peg$currPos;
            s3 = input.charAt(peg$currPos);
            if (peg$r0.test(s3)) {
              peg$currPos++;
            } else {
              s3 = peg$FAILED;
              if (peg$silentFails === 0) {
                peg$fail(peg$e5);
              }
            }
            if (s3 !== peg$FAILED) {
              s4 = [];
              s5 = input.charAt(peg$currPos);
              if (peg$r4.test(s5)) {
                peg$currPos++;
              } else {
                s5 = peg$FAILED;
                if (peg$silentFails === 0) {
                  peg$fail(peg$e17);
                }
              }
              if (s5 !== peg$FAILED) {
                while (s5 !== peg$FAILED) {
                  s4.push(s5);
                  s5 = input.charAt(peg$currPos);
                  if (peg$r4.test(s5)) {
                    peg$currPos++;
                  } else {
                    s5 = peg$FAILED;
                    if (peg$silentFails === 0) {
                      peg$fail(peg$e17);
                    }
                  }
                }
              } else {
                s4 = peg$FAILED;
              }
              if (s4 !== peg$FAILED) {
                s3 = [s3, s4];
                s2 = s3;
              } else {
                peg$currPos = s2;
                s2 = peg$FAILED;
              }
            } else {
              peg$currPos = s2;
              s2 = peg$FAILED;
            }
          }
        }
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = input.charAt(peg$currPos);
      if (peg$r5.test(s3)) {
        peg$currPos++;
      } else {
        s3 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e18);
        }
      }
      if (s3 === peg$FAILED) {
        s3 = null;
      }
      s2 = [s2, s3];
      s1 = s2;
    } else {
      peg$currPos = s1;
      s1 = peg$FAILED;
    }
    if (s1 !== peg$FAILED) {
      s0 = input.substring(s0, peg$currPos);
    } else {
      s0 = s1;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e12);
      }
    }
    return s0;
  }
  function peg$parsesuffixAnnotation() {
    var s0, s1, s2;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r6.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e20);
      }
    }
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      if (s1.length >= 2) {
        s2 = peg$FAILED;
      } else {
        s2 = input.charAt(peg$currPos);
        if (peg$r6.test(s2)) {
          peg$currPos++;
        } else {
          s2 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e20);
          }
        }
      }
    }
    if (s1.length < 1) {
      peg$currPos = s0;
      s0 = peg$FAILED;
    } else {
      s0 = s1;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e19);
      }
    }
    return s0;
  }
  function peg$parsenag() {
    var s0, s2, s3, s4, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    peg$parse_();
    if (input.charCodeAt(peg$currPos) === 36) {
      s2 = peg$c8;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e22);
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = peg$currPos;
      s4 = [];
      s5 = input.charAt(peg$currPos);
      if (peg$r2.test(s5)) {
        peg$currPos++;
      } else {
        s5 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e9);
        }
      }
      if (s5 !== peg$FAILED) {
        while (s5 !== peg$FAILED) {
          s4.push(s5);
          s5 = input.charAt(peg$currPos);
          if (peg$r2.test(s5)) {
            peg$currPos++;
          } else {
            s5 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e9);
            }
          }
        }
      } else {
        s4 = peg$FAILED;
      }
      if (s4 !== peg$FAILED) {
        s3 = input.substring(s3, peg$currPos);
      } else {
        s3 = s4;
      }
      if (s3 !== peg$FAILED) {
        s0 = peg$f6(s3);
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      if (peg$silentFails === 0) {
        peg$fail(peg$e21);
      }
    }
    return s0;
  }
  function peg$parsecomment() {
    var s0;
    s0 = peg$parsebraceComment();
    if (s0 === peg$FAILED) {
      s0 = peg$parserestOfLineComment();
    }
    return s0;
  }
  function peg$parsebraceComment() {
    var s0, s1, s2, s3, s4;
    peg$silentFails++;
    s0 = peg$currPos;
    if (input.charCodeAt(peg$currPos) === 123) {
      s1 = peg$c9;
      peg$currPos++;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e24);
      }
    }
    if (s1 !== peg$FAILED) {
      s2 = peg$currPos;
      s3 = [];
      s4 = input.charAt(peg$currPos);
      if (peg$r7.test(s4)) {
        peg$currPos++;
      } else {
        s4 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e25);
        }
      }
      while (s4 !== peg$FAILED) {
        s3.push(s4);
        s4 = input.charAt(peg$currPos);
        if (peg$r7.test(s4)) {
          peg$currPos++;
        } else {
          s4 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e25);
          }
        }
      }
      s2 = input.substring(s2, peg$currPos);
      if (input.charCodeAt(peg$currPos) === 125) {
        s3 = peg$c10;
        peg$currPos++;
      } else {
        s3 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e26);
        }
      }
      if (s3 !== peg$FAILED) {
        s0 = peg$f7(s2);
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e23);
      }
    }
    return s0;
  }
  function peg$parserestOfLineComment() {
    var s0, s1, s2, s3, s4;
    peg$silentFails++;
    s0 = peg$currPos;
    if (input.charCodeAt(peg$currPos) === 59) {
      s1 = peg$c11;
      peg$currPos++;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e28);
      }
    }
    if (s1 !== peg$FAILED) {
      s2 = peg$currPos;
      s3 = [];
      s4 = input.charAt(peg$currPos);
      if (peg$r8.test(s4)) {
        peg$currPos++;
      } else {
        s4 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e29);
        }
      }
      while (s4 !== peg$FAILED) {
        s3.push(s4);
        s4 = input.charAt(peg$currPos);
        if (peg$r8.test(s4)) {
          peg$currPos++;
        } else {
          s4 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e29);
          }
        }
      }
      s2 = input.substring(s2, peg$currPos);
      s0 = peg$f8(s2);
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e27);
      }
    }
    return s0;
  }
  function peg$parsevariation() {
    var s0, s2, s3, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    peg$parse_();
    if (input.charCodeAt(peg$currPos) === 40) {
      s2 = peg$c12;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e31);
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = peg$parseline();
      if (s3 !== peg$FAILED) {
        peg$parse_();
        if (input.charCodeAt(peg$currPos) === 41) {
          s5 = peg$c13;
          peg$currPos++;
        } else {
          s5 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e32);
          }
        }
        if (s5 !== peg$FAILED) {
          s0 = peg$f9(s3);
        } else {
          peg$currPos = s0;
          s0 = peg$FAILED;
        }
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      if (peg$silentFails === 0) {
        peg$fail(peg$e30);
      }
    }
    return s0;
  }
  function peg$parsegameTerminationMarker() {
    var s0, s1, s3;
    peg$silentFails++;
    s0 = peg$currPos;
    if (input.substr(peg$currPos, 3) === peg$c14) {
      s1 = peg$c14;
      peg$currPos += 3;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e34);
      }
    }
    if (s1 === peg$FAILED) {
      if (input.substr(peg$currPos, 3) === peg$c15) {
        s1 = peg$c15;
        peg$currPos += 3;
      } else {
        s1 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e35);
        }
      }
      if (s1 === peg$FAILED) {
        if (input.substr(peg$currPos, 7) === peg$c16) {
          s1 = peg$c16;
          peg$currPos += 7;
        } else {
          s1 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e36);
          }
        }
        if (s1 === peg$FAILED) {
          if (input.charCodeAt(peg$currPos) === 42) {
            s1 = peg$c17;
            peg$currPos++;
          } else {
            s1 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e37);
            }
          }
        }
      }
    }
    if (s1 !== peg$FAILED) {
      peg$parse_();
      s3 = peg$parsecomment();
      if (s3 === peg$FAILED) {
        s3 = null;
      }
      s0 = peg$f10(s1, s3);
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e33);
      }
    }
    return s0;
  }
  function peg$parse_() {
    var s0, s1;
    peg$silentFails++;
    s0 = [];
    s1 = input.charAt(peg$currPos);
    if (peg$r9.test(s1)) {
      peg$currPos++;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e39);
      }
    }
    while (s1 !== peg$FAILED) {
      s0.push(s1);
      s1 = input.charAt(peg$currPos);
      if (peg$r9.test(s1)) {
        peg$currPos++;
      } else {
        s1 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e39);
        }
      }
    }
    peg$silentFails--;
    s1 = peg$FAILED;
    if (peg$silentFails === 0) {
      peg$fail(peg$e38);
    }
    return s0;
  }
  peg$result = peg$startRuleFunction();
  if (options.peg$library) {
    return (
      /** @type {any} */
      {
        peg$result,
        peg$currPos,
        peg$FAILED,
        peg$maxFailExpected,
        peg$maxFailPos
      }
    );
  }
  if (peg$result !== peg$FAILED && peg$currPos === input.length) {
    return peg$result;
  } else {
    if (peg$result !== peg$FAILED && peg$currPos < input.length) {
      peg$fail(peg$endExpectation());
    }
    throw peg$buildStructuredError(
      peg$maxFailExpected,
      peg$maxFailPos < input.length ? input.charAt(peg$maxFailPos) : null,
      peg$maxFailPos < input.length ? peg$computeLocation(peg$maxFailPos, peg$maxFailPos + 1) : peg$computeLocation(peg$maxFailPos, peg$maxFailPos)
    );
  }
}
var MASK64 = 0xffffffffffffffffn;
function rotl(x, k) {
  return (x << k | x >> 64n - k) & 0xffffffffffffffffn;
}
function wrappingMul(x, y) {
  return x * y & MASK64;
}
function xoroshiro128(state) {
  return function() {
    let s0 = BigInt(state & MASK64);
    let s1 = BigInt(state >> 64n & MASK64);
    const result = wrappingMul(rotl(wrappingMul(s0, 5n), 7n), 9n);
    s1 ^= s0;
    s0 = (rotl(s0, 24n) ^ s1 ^ s1 << 16n) & MASK64;
    s1 = rotl(s1, 37n);
    state = s1 << 64n | s0;
    return result;
  };
}
var rand = xoroshiro128(0xa187eb39cdcaed8f31c4b365b102e01en);
var PIECE_KEYS = Array.from({ length: 2 }, () => Array.from({ length: 6 }, () => Array.from({ length: 128 }, () => rand())));
var EP_KEYS = Array.from({ length: 8 }, () => rand());
var CASTLING_KEYS = Array.from({ length: 16 }, () => rand());
var SIDE_KEY = rand();
var WHITE = "w";
var BLACK = "b";
var PAWN = "p";
var KNIGHT = "n";
var BISHOP = "b";
var ROOK = "r";
var QUEEN = "q";
var KING = "k";
var DEFAULT_POSITION = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
var Move = class {
  color;
  from;
  to;
  piece;
  captured;
  promotion;
  /**
   * @deprecated This field is deprecated and will be removed in version 2.0.0.
   * Please use move descriptor functions instead: `isCapture`, `isPromotion`,
   * `isEnPassant`, `isKingsideCastle`, `isQueensideCastle`, `isCastle`, and
   * `isBigPawn`
   */
  flags;
  san;
  lan;
  before;
  after;
  constructor(chess, internal) {
    const { color, piece, from, to, flags, captured, promotion } = internal;
    const fromAlgebraic = algebraic(from);
    const toAlgebraic = algebraic(to);
    this.color = color;
    this.piece = piece;
    this.from = fromAlgebraic;
    this.to = toAlgebraic;
    this.san = chess["_moveToSan"](internal, chess["_moves"]({ legal: true }));
    this.lan = fromAlgebraic + toAlgebraic;
    this.before = chess.fen();
    chess["_makeMove"](internal);
    this.after = chess.fen();
    chess["_undoMove"]();
    this.flags = "";
    for (const flag in BITS) {
      if (BITS[flag] & flags) {
        this.flags += FLAGS[flag];
      }
    }
    if (captured) {
      this.captured = captured;
    }
    if (promotion) {
      this.promotion = promotion;
      this.lan += promotion;
    }
  }
  isCapture() {
    return this.flags.indexOf(FLAGS["CAPTURE"]) > -1;
  }
  isPromotion() {
    return this.flags.indexOf(FLAGS["PROMOTION"]) > -1;
  }
  isEnPassant() {
    return this.flags.indexOf(FLAGS["EP_CAPTURE"]) > -1;
  }
  isKingsideCastle() {
    return this.flags.indexOf(FLAGS["KSIDE_CASTLE"]) > -1;
  }
  isQueensideCastle() {
    return this.flags.indexOf(FLAGS["QSIDE_CASTLE"]) > -1;
  }
  isBigPawn() {
    return this.flags.indexOf(FLAGS["BIG_PAWN"]) > -1;
  }
};
var EMPTY = -1;
var FLAGS = {
  NORMAL: "n",
  CAPTURE: "c",
  BIG_PAWN: "b",
  EP_CAPTURE: "e",
  PROMOTION: "p",
  KSIDE_CASTLE: "k",
  QSIDE_CASTLE: "q",
  NULL_MOVE: "-"
};
var BITS = {
  NORMAL: 1,
  CAPTURE: 2,
  BIG_PAWN: 4,
  EP_CAPTURE: 8,
  PROMOTION: 16,
  KSIDE_CASTLE: 32,
  QSIDE_CASTLE: 64,
  NULL_MOVE: 128
};
var SEVEN_TAG_ROSTER = {
  Event: "?",
  Site: "?",
  Date: "????.??.??",
  Round: "?",
  White: "?",
  Black: "?",
  Result: "*"
};
var SUPLEMENTAL_TAGS = {
  WhiteTitle: null,
  BlackTitle: null,
  WhiteElo: null,
  BlackElo: null,
  WhiteUSCF: null,
  BlackUSCF: null,
  WhiteNA: null,
  BlackNA: null,
  WhiteType: null,
  BlackType: null,
  EventDate: null,
  EventSponsor: null,
  Section: null,
  Stage: null,
  Board: null,
  Opening: null,
  Variation: null,
  SubVariation: null,
  ECO: null,
  NIC: null,
  Time: null,
  UTCTime: null,
  UTCDate: null,
  TimeControl: null,
  SetUp: null,
  FEN: null,
  Termination: null,
  Annotator: null,
  Mode: null,
  PlyCount: null
};
var HEADER_TEMPLATE = {
  ...SEVEN_TAG_ROSTER,
  ...SUPLEMENTAL_TAGS
};
var Ox88 = {
  a8: 0,
  b8: 1,
  c8: 2,
  d8: 3,
  e8: 4,
  f8: 5,
  g8: 6,
  h8: 7,
  a7: 16,
  b7: 17,
  c7: 18,
  d7: 19,
  e7: 20,
  f7: 21,
  g7: 22,
  h7: 23,
  a6: 32,
  b6: 33,
  c6: 34,
  d6: 35,
  e6: 36,
  f6: 37,
  g6: 38,
  h6: 39,
  a5: 48,
  b5: 49,
  c5: 50,
  d5: 51,
  e5: 52,
  f5: 53,
  g5: 54,
  h5: 55,
  a4: 64,
  b4: 65,
  c4: 66,
  d4: 67,
  e4: 68,
  f4: 69,
  g4: 70,
  h4: 71,
  a3: 80,
  b3: 81,
  c3: 82,
  d3: 83,
  e3: 84,
  f3: 85,
  g3: 86,
  h3: 87,
  a2: 96,
  b2: 97,
  c2: 98,
  d2: 99,
  e2: 100,
  f2: 101,
  g2: 102,
  h2: 103,
  a1: 112,
  b1: 113,
  c1: 114,
  d1: 115,
  e1: 116,
  f1: 117,
  g1: 118,
  h1: 119
};
var PAWN_OFFSETS = {
  b: [16, 32, 17, 15],
  w: [-16, -32, -17, -15]
};
var PIECE_OFFSETS = {
  n: [-18, -33, -31, -14, 18, 33, 31, 14],
  b: [-17, -15, 17, 15],
  r: [-16, 1, 16, -1],
  q: [-17, -16, -15, 1, 17, 16, 15, -1],
  k: [-17, -16, -15, 1, 17, 16, 15, -1]
};
var ATTACKS = [
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  24,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  2,
  24,
  2,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  2,
  53,
  56,
  53,
  2,
  0,
  0,
  0,
  0,
  0,
  0,
  24,
  24,
  24,
  24,
  24,
  24,
  56,
  0,
  56,
  24,
  24,
  24,
  24,
  24,
  24,
  0,
  0,
  0,
  0,
  0,
  0,
  2,
  53,
  56,
  53,
  2,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  2,
  24,
  2,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  24,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  0,
  0,
  20,
  0,
  0,
  20,
  0,
  0,
  0,
  0,
  0,
  0,
  24,
  0,
  0,
  0,
  0,
  0,
  0,
  20
];
var RAYS = [
  17,
  0,
  0,
  0,
  0,
  0,
  0,
  16,
  0,
  0,
  0,
  0,
  0,
  0,
  15,
  0,
  0,
  17,
  0,
  0,
  0,
  0,
  0,
  16,
  0,
  0,
  0,
  0,
  0,
  15,
  0,
  0,
  0,
  0,
  17,
  0,
  0,
  0,
  0,
  16,
  0,
  0,
  0,
  0,
  15,
  0,
  0,
  0,
  0,
  0,
  0,
  17,
  0,
  0,
  0,
  16,
  0,
  0,
  0,
  15,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  17,
  0,
  0,
  16,
  0,
  0,
  15,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  17,
  0,
  16,
  0,
  15,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  17,
  16,
  15,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  1,
  1,
  1,
  0,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  -15,
  -16,
  -17,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  -15,
  0,
  -16,
  0,
  -17,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  -15,
  0,
  0,
  -16,
  0,
  0,
  -17,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  -15,
  0,
  0,
  0,
  -16,
  0,
  0,
  0,
  -17,
  0,
  0,
  0,
  0,
  0,
  0,
  -15,
  0,
  0,
  0,
  0,
  -16,
  0,
  0,
  0,
  0,
  -17,
  0,
  0,
  0,
  0,
  -15,
  0,
  0,
  0,
  0,
  0,
  -16,
  0,
  0,
  0,
  0,
  0,
  -17,
  0,
  0,
  -15,
  0,
  0,
  0,
  0,
  0,
  0,
  -16,
  0,
  0,
  0,
  0,
  0,
  0,
  -17
];
var PIECE_MASKS = { p: 1, n: 2, b: 4, r: 8, q: 16, k: 32 };
var SYMBOLS = "pnbrqkPNBRQK";
var PROMOTIONS = [KNIGHT, BISHOP, ROOK, QUEEN];
var RANK_1 = 7;
var RANK_2 = 6;
var RANK_7 = 1;
var RANK_8 = 0;
var SIDES = {
  [KING]: BITS.KSIDE_CASTLE,
  [QUEEN]: BITS.QSIDE_CASTLE
};
var ROOKS = {
  w: [
    { square: Ox88.a1, flag: BITS.QSIDE_CASTLE },
    { square: Ox88.h1, flag: BITS.KSIDE_CASTLE }
  ],
  b: [
    { square: Ox88.a8, flag: BITS.QSIDE_CASTLE },
    { square: Ox88.h8, flag: BITS.KSIDE_CASTLE }
  ]
};
var SECOND_RANK = { b: RANK_7, w: RANK_2 };
var SAN_NULLMOVE = "--";
function rank(square) {
  return square >> 4;
}
function file(square) {
  return square & 15;
}
function isDigit(c) {
  return "0123456789".indexOf(c) !== -1;
}
function algebraic(square) {
  const f = file(square);
  const r = rank(square);
  return "abcdefgh".substring(f, f + 1) + "87654321".substring(r, r + 1);
}
function swapColor(color) {
  return color === WHITE ? BLACK : WHITE;
}
function validateFen(fen) {
  const tokens = fen.split(/\s+/);
  if (tokens.length !== 6) {
    return {
      ok: false,
      error: "Invalid FEN: must contain six space-delimited fields"
    };
  }
  const moveNumber = parseInt(tokens[5], 10);
  if (isNaN(moveNumber) || moveNumber <= 0) {
    return {
      ok: false,
      error: "Invalid FEN: move number must be a positive integer"
    };
  }
  const halfMoves = parseInt(tokens[4], 10);
  if (isNaN(halfMoves) || halfMoves < 0) {
    return {
      ok: false,
      error: "Invalid FEN: half move counter number must be a non-negative integer"
    };
  }
  if (!/^(-|[abcdefgh][36])$/.test(tokens[3])) {
    return { ok: false, error: "Invalid FEN: en-passant square is invalid" };
  }
  if (/[^kKqQ-]/.test(tokens[2])) {
    return { ok: false, error: "Invalid FEN: castling availability is invalid" };
  }
  if (!/^(w|b)$/.test(tokens[1])) {
    return { ok: false, error: "Invalid FEN: side-to-move is invalid" };
  }
  const rows = tokens[0].split("/");
  if (rows.length !== 8) {
    return {
      ok: false,
      error: "Invalid FEN: piece data does not contain 8 '/'-delimited rows"
    };
  }
  for (let i = 0; i < rows.length; i++) {
    let sumFields = 0;
    let previousWasNumber = false;
    for (let k = 0; k < rows[i].length; k++) {
      if (isDigit(rows[i][k])) {
        if (previousWasNumber) {
          return {
            ok: false,
            error: "Invalid FEN: piece data is invalid (consecutive number)"
          };
        }
        sumFields += parseInt(rows[i][k], 10);
        previousWasNumber = true;
      } else {
        if (!/^[prnbqkPRNBQK]$/.test(rows[i][k])) {
          return {
            ok: false,
            error: "Invalid FEN: piece data is invalid (invalid piece)"
          };
        }
        sumFields += 1;
        previousWasNumber = false;
      }
    }
    if (sumFields !== 8) {
      return {
        ok: false,
        error: "Invalid FEN: piece data is invalid (too many squares in rank)"
      };
    }
  }
  if (tokens[3][1] == "3" && tokens[1] == "w" || tokens[3][1] == "6" && tokens[1] == "b") {
    return { ok: false, error: "Invalid FEN: illegal en-passant square" };
  }
  const kings = [
    { color: "white", regex: /K/g },
    { color: "black", regex: /k/g }
  ];
  for (const { color, regex } of kings) {
    if (!regex.test(tokens[0])) {
      return { ok: false, error: `Invalid FEN: missing ${color} king` };
    }
    if ((tokens[0].match(regex) || []).length > 1) {
      return { ok: false, error: `Invalid FEN: too many ${color} kings` };
    }
  }
  if (Array.from(rows[0] + rows[7]).some((char) => char.toUpperCase() === "P")) {
    return {
      ok: false,
      error: "Invalid FEN: some pawns are on the edge rows"
    };
  }
  return { ok: true };
}
function getDisambiguator(move, moves) {
  const from = move.from;
  const to = move.to;
  const piece = move.piece;
  let ambiguities = 0;
  let sameRank = 0;
  let sameFile = 0;
  for (let i = 0, len = moves.length; i < len; i++) {
    const ambigFrom = moves[i].from;
    const ambigTo = moves[i].to;
    const ambigPiece = moves[i].piece;
    if (piece === ambigPiece && from !== ambigFrom && to === ambigTo) {
      ambiguities++;
      if (rank(from) === rank(ambigFrom)) {
        sameRank++;
      }
      if (file(from) === file(ambigFrom)) {
        sameFile++;
      }
    }
  }
  if (ambiguities > 0) {
    if (sameRank > 0 && sameFile > 0) {
      return algebraic(from);
    } else if (sameFile > 0) {
      return algebraic(from).charAt(1);
    } else {
      return algebraic(from).charAt(0);
    }
  }
  return "";
}
function addMove(moves, color, from, to, piece, captured = void 0, flags = BITS.NORMAL) {
  const r = rank(to);
  if (piece === PAWN && (r === RANK_1 || r === RANK_8)) {
    for (let i = 0; i < PROMOTIONS.length; i++) {
      const promotion = PROMOTIONS[i];
      moves.push({
        color,
        from,
        to,
        piece,
        captured,
        promotion,
        flags: flags | BITS.PROMOTION
      });
    }
  } else {
    moves.push({
      color,
      from,
      to,
      piece,
      captured,
      flags
    });
  }
}
function inferPieceType(san) {
  let pieceType = san.charAt(0);
  if (pieceType >= "a" && pieceType <= "h") {
    const matches = san.match(/[a-h]\d.*[a-h]\d/);
    if (matches) {
      return void 0;
    }
    return PAWN;
  }
  pieceType = pieceType.toLowerCase();
  if (pieceType === "o") {
    return KING;
  }
  return pieceType;
}
function strippedSan(move) {
  return move.replace(/=/, "").replace(/[+#]?[?!]*$/, "");
}
var Chess = class {
  _board = new Array(128);
  _turn = WHITE;
  _header = {};
  _kings = { w: EMPTY, b: EMPTY };
  _epSquare = -1;
  _halfMoves = 0;
  _moveNumber = 0;
  _history = [];
  _comments = {};
  _castling = { w: 0, b: 0 };
  _hash = 0n;
  // tracks number of times a position has been seen for repetition checking
  _positionCount = /* @__PURE__ */ new Map();
  constructor(fen = DEFAULT_POSITION, { skipValidation = false } = {}) {
    this.load(fen, { skipValidation });
  }
  clear({ preserveHeaders = false } = {}) {
    this._board = new Array(128);
    this._kings = { w: EMPTY, b: EMPTY };
    this._turn = WHITE;
    this._castling = { w: 0, b: 0 };
    this._epSquare = EMPTY;
    this._halfMoves = 0;
    this._moveNumber = 1;
    this._history = [];
    this._comments = {};
    this._header = preserveHeaders ? this._header : { ...HEADER_TEMPLATE };
    this._hash = this._computeHash();
    this._positionCount = /* @__PURE__ */ new Map();
    this._header["SetUp"] = null;
    this._header["FEN"] = null;
  }
  load(fen, { skipValidation = false, preserveHeaders = false } = {}) {
    let tokens = fen.split(/\s+/);
    if (tokens.length >= 2 && tokens.length < 6) {
      const adjustments = ["-", "-", "0", "1"];
      fen = tokens.concat(adjustments.slice(-(6 - tokens.length))).join(" ");
    }
    tokens = fen.split(/\s+/);
    if (!skipValidation) {
      const { ok, error } = validateFen(fen);
      if (!ok) {
        throw new Error(error);
      }
    }
    const position = tokens[0];
    let square = 0;
    this.clear({ preserveHeaders });
    for (let i = 0; i < position.length; i++) {
      const piece = position.charAt(i);
      if (piece === "/") {
        square += 8;
      } else if (isDigit(piece)) {
        square += parseInt(piece, 10);
      } else {
        const color = piece < "a" ? WHITE : BLACK;
        this._put({ type: piece.toLowerCase(), color }, algebraic(square));
        square++;
      }
    }
    this._turn = tokens[1];
    if (tokens[2].indexOf("K") > -1) {
      this._castling.w |= BITS.KSIDE_CASTLE;
    }
    if (tokens[2].indexOf("Q") > -1) {
      this._castling.w |= BITS.QSIDE_CASTLE;
    }
    if (tokens[2].indexOf("k") > -1) {
      this._castling.b |= BITS.KSIDE_CASTLE;
    }
    if (tokens[2].indexOf("q") > -1) {
      this._castling.b |= BITS.QSIDE_CASTLE;
    }
    this._epSquare = tokens[3] === "-" ? EMPTY : Ox88[tokens[3]];
    this._halfMoves = parseInt(tokens[4], 10);
    this._moveNumber = parseInt(tokens[5], 10);
    this._hash = this._computeHash();
    this._updateSetup(fen);
    this._incPositionCount();
  }
  fen({ forceEnpassantSquare = false } = {}) {
    let empty = 0;
    let fen = "";
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      if (this._board[i]) {
        if (empty > 0) {
          fen += empty;
          empty = 0;
        }
        const { color, type: piece } = this._board[i];
        fen += color === WHITE ? piece.toUpperCase() : piece.toLowerCase();
      } else {
        empty++;
      }
      if (i + 1 & 136) {
        if (empty > 0) {
          fen += empty;
        }
        if (i !== Ox88.h1) {
          fen += "/";
        }
        empty = 0;
        i += 8;
      }
    }
    let castling = "";
    if (this._castling[WHITE] & BITS.KSIDE_CASTLE) {
      castling += "K";
    }
    if (this._castling[WHITE] & BITS.QSIDE_CASTLE) {
      castling += "Q";
    }
    if (this._castling[BLACK] & BITS.KSIDE_CASTLE) {
      castling += "k";
    }
    if (this._castling[BLACK] & BITS.QSIDE_CASTLE) {
      castling += "q";
    }
    castling = castling || "-";
    let epSquare = "-";
    if (this._epSquare !== EMPTY) {
      if (forceEnpassantSquare) {
        epSquare = algebraic(this._epSquare);
      } else {
        const bigPawnSquare = this._epSquare + (this._turn === WHITE ? 16 : -16);
        const squares = [bigPawnSquare + 1, bigPawnSquare - 1];
        for (const square of squares) {
          if (square & 136) {
            continue;
          }
          const color = this._turn;
          if (this._board[square]?.color === color && this._board[square]?.type === PAWN) {
            this._makeMove({
              color,
              from: square,
              to: this._epSquare,
              piece: PAWN,
              captured: PAWN,
              flags: BITS.EP_CAPTURE
            });
            const isLegal = !this._isKingAttacked(color);
            this._undoMove();
            if (isLegal) {
              epSquare = algebraic(this._epSquare);
              break;
            }
          }
        }
      }
    }
    return [
      fen,
      this._turn,
      castling,
      epSquare,
      this._halfMoves,
      this._moveNumber
    ].join(" ");
  }
  _pieceKey(i) {
    if (!this._board[i]) {
      return 0n;
    }
    const { color, type } = this._board[i];
    const colorIndex = {
      w: 0,
      b: 1
    }[color];
    const typeIndex = {
      p: 0,
      n: 1,
      b: 2,
      r: 3,
      q: 4,
      k: 5
    }[type];
    return PIECE_KEYS[colorIndex][typeIndex][i];
  }
  _epKey() {
    return this._epSquare === EMPTY ? 0n : EP_KEYS[this._epSquare & 7];
  }
  _castlingKey() {
    const index = this._castling.w >> 5 | this._castling.b >> 3;
    return CASTLING_KEYS[index];
  }
  _computeHash() {
    let hash = 0n;
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      if (i & 136) {
        i += 7;
        continue;
      }
      if (this._board[i]) {
        hash ^= this._pieceKey(i);
      }
    }
    hash ^= this._epKey();
    hash ^= this._castlingKey();
    if (this._turn === "b") {
      hash ^= SIDE_KEY;
    }
    return hash;
  }
  /*
   * Called when the initial board setup is changed with put() or remove().
   * modifies the SetUp and FEN properties of the header object. If the FEN
   * is equal to the default position, the SetUp and FEN are deleted the setup
   * is only updated if history.length is zero, ie moves haven't been made.
   */
  _updateSetup(fen) {
    if (this._history.length > 0)
      return;
    if (fen !== DEFAULT_POSITION) {
      this._header["SetUp"] = "1";
      this._header["FEN"] = fen;
    } else {
      this._header["SetUp"] = null;
      this._header["FEN"] = null;
    }
  }
  reset() {
    this.load(DEFAULT_POSITION);
  }
  get(square) {
    return this._board[Ox88[square]];
  }
  findPiece(piece) {
    const squares = [];
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      if (i & 136) {
        i += 7;
        continue;
      }
      if (!this._board[i] || this._board[i]?.color !== piece.color) {
        continue;
      }
      if (this._board[i].color === piece.color && this._board[i].type === piece.type) {
        squares.push(algebraic(i));
      }
    }
    return squares;
  }
  put({ type, color }, square) {
    if (this._put({ type, color }, square)) {
      this._updateCastlingRights();
      this._updateEnPassantSquare();
      this._updateSetup(this.fen());
      return true;
    }
    return false;
  }
  _set(sq, piece) {
    this._hash ^= this._pieceKey(sq);
    this._board[sq] = piece;
    this._hash ^= this._pieceKey(sq);
  }
  _put({ type, color }, square) {
    if (SYMBOLS.indexOf(type.toLowerCase()) === -1) {
      return false;
    }
    if (!(square in Ox88)) {
      return false;
    }
    const sq = Ox88[square];
    if (type == KING && !(this._kings[color] == EMPTY || this._kings[color] == sq)) {
      return false;
    }
    const currentPieceOnSquare = this._board[sq];
    if (currentPieceOnSquare && currentPieceOnSquare.type === KING) {
      this._kings[currentPieceOnSquare.color] = EMPTY;
    }
    this._set(sq, { type, color });
    if (type === KING) {
      this._kings[color] = sq;
    }
    return true;
  }
  _clear(sq) {
    this._hash ^= this._pieceKey(sq);
    delete this._board[sq];
  }
  remove(square) {
    const piece = this.get(square);
    this._clear(Ox88[square]);
    if (piece && piece.type === KING) {
      this._kings[piece.color] = EMPTY;
    }
    this._updateCastlingRights();
    this._updateEnPassantSquare();
    this._updateSetup(this.fen());
    return piece;
  }
  _updateCastlingRights() {
    this._hash ^= this._castlingKey();
    const whiteKingInPlace = this._board[Ox88.e1]?.type === KING && this._board[Ox88.e1]?.color === WHITE;
    const blackKingInPlace = this._board[Ox88.e8]?.type === KING && this._board[Ox88.e8]?.color === BLACK;
    if (!whiteKingInPlace || this._board[Ox88.a1]?.type !== ROOK || this._board[Ox88.a1]?.color !== WHITE) {
      this._castling.w &= -65;
    }
    if (!whiteKingInPlace || this._board[Ox88.h1]?.type !== ROOK || this._board[Ox88.h1]?.color !== WHITE) {
      this._castling.w &= -33;
    }
    if (!blackKingInPlace || this._board[Ox88.a8]?.type !== ROOK || this._board[Ox88.a8]?.color !== BLACK) {
      this._castling.b &= -65;
    }
    if (!blackKingInPlace || this._board[Ox88.h8]?.type !== ROOK || this._board[Ox88.h8]?.color !== BLACK) {
      this._castling.b &= -33;
    }
    this._hash ^= this._castlingKey();
  }
  _updateEnPassantSquare() {
    if (this._epSquare === EMPTY) {
      return;
    }
    const startSquare = this._epSquare + (this._turn === WHITE ? -16 : 16);
    const currentSquare = this._epSquare + (this._turn === WHITE ? 16 : -16);
    const attackers = [currentSquare + 1, currentSquare - 1];
    if (this._board[startSquare] !== null || this._board[this._epSquare] !== null || this._board[currentSquare]?.color !== swapColor(this._turn) || this._board[currentSquare]?.type !== PAWN) {
      this._hash ^= this._epKey();
      this._epSquare = EMPTY;
      return;
    }
    const canCapture = (square) => !(square & 136) && this._board[square]?.color === this._turn && this._board[square]?.type === PAWN;
    if (!attackers.some(canCapture)) {
      this._hash ^= this._epKey();
      this._epSquare = EMPTY;
    }
  }
  _attacked(color, square, verbose) {
    const attackers = [];
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      if (i & 136) {
        i += 7;
        continue;
      }
      if (this._board[i] === void 0 || this._board[i].color !== color) {
        continue;
      }
      const piece = this._board[i];
      const difference = i - square;
      if (difference === 0) {
        continue;
      }
      const index = difference + 119;
      if (ATTACKS[index] & PIECE_MASKS[piece.type]) {
        if (piece.type === PAWN) {
          if (difference > 0 && piece.color === WHITE || difference <= 0 && piece.color === BLACK) {
            if (!verbose) {
              return true;
            } else {
              attackers.push(algebraic(i));
            }
          }
          continue;
        }
        if (piece.type === "n" || piece.type === "k") {
          if (!verbose) {
            return true;
          } else {
            attackers.push(algebraic(i));
            continue;
          }
        }
        const offset = RAYS[index];
        let j = i + offset;
        let blocked = false;
        while (j !== square) {
          if (this._board[j] != null) {
            blocked = true;
            break;
          }
          j += offset;
        }
        if (!blocked) {
          if (!verbose) {
            return true;
          } else {
            attackers.push(algebraic(i));
            continue;
          }
        }
      }
    }
    if (verbose) {
      return attackers;
    } else {
      return false;
    }
  }
  attackers(square, attackedBy) {
    if (!attackedBy) {
      return this._attacked(this._turn, Ox88[square], true);
    } else {
      return this._attacked(attackedBy, Ox88[square], true);
    }
  }
  _isKingAttacked(color) {
    const square = this._kings[color];
    return square === -1 ? false : this._attacked(swapColor(color), square);
  }
  hash() {
    return this._hash.toString(16);
  }
  isAttacked(square, attackedBy) {
    return this._attacked(attackedBy, Ox88[square]);
  }
  isCheck() {
    return this._isKingAttacked(this._turn);
  }
  inCheck() {
    return this.isCheck();
  }
  isCheckmate() {
    return this.isCheck() && this._moves().length === 0;
  }
  isStalemate() {
    return !this.isCheck() && this._moves().length === 0;
  }
  isInsufficientMaterial() {
    const pieces = {
      b: 0,
      n: 0,
      r: 0,
      q: 0,
      k: 0,
      p: 0
    };
    const bishops = [];
    let numPieces = 0;
    let squareColor = 0;
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      squareColor = (squareColor + 1) % 2;
      if (i & 136) {
        i += 7;
        continue;
      }
      const piece = this._board[i];
      if (piece) {
        pieces[piece.type] = piece.type in pieces ? pieces[piece.type] + 1 : 1;
        if (piece.type === BISHOP) {
          bishops.push(squareColor);
        }
        numPieces++;
      }
    }
    if (numPieces === 2) {
      return true;
    } else if (
      // k vs. kn .... or .... k vs. kb
      numPieces === 3 && (pieces[BISHOP] === 1 || pieces[KNIGHT] === 1)
    ) {
      return true;
    } else if (numPieces === pieces[BISHOP] + 2) {
      let sum = 0;
      const len = bishops.length;
      for (let i = 0; i < len; i++) {
        sum += bishops[i];
      }
      if (sum === 0 || sum === len) {
        return true;
      }
    }
    return false;
  }
  isThreefoldRepetition() {
    return this._getPositionCount(this._hash) >= 3;
  }
  isDrawByFiftyMoves() {
    return this._halfMoves >= 100;
  }
  isDraw() {
    return this.isDrawByFiftyMoves() || this.isStalemate() || this.isInsufficientMaterial() || this.isThreefoldRepetition();
  }
  isGameOver() {
    return this.isCheckmate() || this.isDraw();
  }
  moves({ verbose = false, square = void 0, piece = void 0 } = {}) {
    const moves = this._moves({ square, piece });
    if (verbose) {
      return moves.map((move) => new Move(this, move));
    } else {
      return moves.map((move) => this._moveToSan(move, moves));
    }
  }
  _moves({ legal = true, piece = void 0, square = void 0 } = {}) {
    const forSquare = square ? square.toLowerCase() : void 0;
    const forPiece = piece?.toLowerCase();
    const moves = [];
    const us = this._turn;
    const them = swapColor(us);
    let firstSquare = Ox88.a8;
    let lastSquare = Ox88.h1;
    let singleSquare = false;
    if (forSquare) {
      if (!(forSquare in Ox88)) {
        return [];
      } else {
        firstSquare = lastSquare = Ox88[forSquare];
        singleSquare = true;
      }
    }
    for (let from = firstSquare; from <= lastSquare; from++) {
      if (from & 136) {
        from += 7;
        continue;
      }
      if (!this._board[from] || this._board[from].color === them) {
        continue;
      }
      const { type } = this._board[from];
      let to;
      if (type === PAWN) {
        if (forPiece && forPiece !== type)
          continue;
        to = from + PAWN_OFFSETS[us][0];
        if (!this._board[to]) {
          addMove(moves, us, from, to, PAWN);
          to = from + PAWN_OFFSETS[us][1];
          if (SECOND_RANK[us] === rank(from) && !this._board[to]) {
            addMove(moves, us, from, to, PAWN, void 0, BITS.BIG_PAWN);
          }
        }
        for (let j = 2; j < 4; j++) {
          to = from + PAWN_OFFSETS[us][j];
          if (to & 136)
            continue;
          if (this._board[to]?.color === them) {
            addMove(moves, us, from, to, PAWN, this._board[to].type, BITS.CAPTURE);
          } else if (to === this._epSquare) {
            addMove(moves, us, from, to, PAWN, PAWN, BITS.EP_CAPTURE);
          }
        }
      } else {
        if (forPiece && forPiece !== type)
          continue;
        for (let j = 0, len = PIECE_OFFSETS[type].length; j < len; j++) {
          const offset = PIECE_OFFSETS[type][j];
          to = from;
          while (true) {
            to += offset;
            if (to & 136)
              break;
            if (!this._board[to]) {
              addMove(moves, us, from, to, type);
            } else {
              if (this._board[to].color === us)
                break;
              addMove(moves, us, from, to, type, this._board[to].type, BITS.CAPTURE);
              break;
            }
            if (type === KNIGHT || type === KING)
              break;
          }
        }
      }
    }
    if (forPiece === void 0 || forPiece === KING) {
      if (!singleSquare || lastSquare === this._kings[us]) {
        if (this._castling[us] & BITS.KSIDE_CASTLE) {
          const castlingFrom = this._kings[us];
          const castlingTo = castlingFrom + 2;
          if (!this._board[castlingFrom + 1] && !this._board[castlingTo] && !this._attacked(them, this._kings[us]) && !this._attacked(them, castlingFrom + 1) && !this._attacked(them, castlingTo)) {
            addMove(moves, us, this._kings[us], castlingTo, KING, void 0, BITS.KSIDE_CASTLE);
          }
        }
        if (this._castling[us] & BITS.QSIDE_CASTLE) {
          const castlingFrom = this._kings[us];
          const castlingTo = castlingFrom - 2;
          if (!this._board[castlingFrom - 1] && !this._board[castlingFrom - 2] && !this._board[castlingFrom - 3] && !this._attacked(them, this._kings[us]) && !this._attacked(them, castlingFrom - 1) && !this._attacked(them, castlingTo)) {
            addMove(moves, us, this._kings[us], castlingTo, KING, void 0, BITS.QSIDE_CASTLE);
          }
        }
      }
    }
    if (!legal || this._kings[us] === -1) {
      return moves;
    }
    const legalMoves = [];
    for (let i = 0, len = moves.length; i < len; i++) {
      this._makeMove(moves[i]);
      if (!this._isKingAttacked(us)) {
        legalMoves.push(moves[i]);
      }
      this._undoMove();
    }
    return legalMoves;
  }
  move(move, { strict = false } = {}) {
    let moveObj = null;
    if (typeof move === "string") {
      moveObj = this._moveFromSan(move, strict);
    } else if (move === null) {
      moveObj = this._moveFromSan(SAN_NULLMOVE, strict);
    } else if (typeof move === "object") {
      const moves = this._moves();
      for (let i = 0, len = moves.length; i < len; i++) {
        if (move.from === algebraic(moves[i].from) && move.to === algebraic(moves[i].to) && (!("promotion" in moves[i]) || move.promotion === moves[i].promotion)) {
          moveObj = moves[i];
          break;
        }
      }
    }
    if (!moveObj) {
      if (typeof move === "string") {
        throw new Error(`Invalid move: ${move}`);
      } else {
        throw new Error(`Invalid move: ${JSON.stringify(move)}`);
      }
    }
    if (this.isCheck() && moveObj.flags & BITS.NULL_MOVE) {
      throw new Error("Null move not allowed when in check");
    }
    const prettyMove = new Move(this, moveObj);
    this._makeMove(moveObj);
    this._incPositionCount();
    return prettyMove;
  }
  _push(move) {
    this._history.push({
      move,
      kings: { b: this._kings.b, w: this._kings.w },
      turn: this._turn,
      castling: { b: this._castling.b, w: this._castling.w },
      epSquare: this._epSquare,
      halfMoves: this._halfMoves,
      moveNumber: this._moveNumber
    });
  }
  _movePiece(from, to) {
    this._hash ^= this._pieceKey(from);
    this._board[to] = this._board[from];
    delete this._board[from];
    this._hash ^= this._pieceKey(to);
  }
  _makeMove(move) {
    const us = this._turn;
    const them = swapColor(us);
    this._push(move);
    if (move.flags & BITS.NULL_MOVE) {
      if (us === BLACK) {
        this._moveNumber++;
      }
      this._halfMoves++;
      this._turn = them;
      this._epSquare = EMPTY;
      return;
    }
    this._hash ^= this._epKey();
    this._hash ^= this._castlingKey();
    if (move.captured) {
      this._hash ^= this._pieceKey(move.to);
    }
    this._movePiece(move.from, move.to);
    if (move.flags & BITS.EP_CAPTURE) {
      if (this._turn === BLACK) {
        this._clear(move.to - 16);
      } else {
        this._clear(move.to + 16);
      }
    }
    if (move.promotion) {
      this._clear(move.to);
      this._set(move.to, { type: move.promotion, color: us });
    }
    if (this._board[move.to].type === KING) {
      this._kings[us] = move.to;
      if (move.flags & BITS.KSIDE_CASTLE) {
        const castlingTo = move.to - 1;
        const castlingFrom = move.to + 1;
        this._movePiece(castlingFrom, castlingTo);
      } else if (move.flags & BITS.QSIDE_CASTLE) {
        const castlingTo = move.to + 1;
        const castlingFrom = move.to - 2;
        this._movePiece(castlingFrom, castlingTo);
      }
      this._castling[us] = 0;
    }
    if (this._castling[us]) {
      for (let i = 0, len = ROOKS[us].length; i < len; i++) {
        if (move.from === ROOKS[us][i].square && this._castling[us] & ROOKS[us][i].flag) {
          this._castling[us] ^= ROOKS[us][i].flag;
          break;
        }
      }
    }
    if (this._castling[them]) {
      for (let i = 0, len = ROOKS[them].length; i < len; i++) {
        if (move.to === ROOKS[them][i].square && this._castling[them] & ROOKS[them][i].flag) {
          this._castling[them] ^= ROOKS[them][i].flag;
          break;
        }
      }
    }
    this._hash ^= this._castlingKey();
    if (move.flags & BITS.BIG_PAWN) {
      let epSquare;
      if (us === BLACK) {
        epSquare = move.to - 16;
      } else {
        epSquare = move.to + 16;
      }
      if (!(move.to - 1 & 136) && this._board[move.to - 1]?.type === PAWN && this._board[move.to - 1]?.color === them || !(move.to + 1 & 136) && this._board[move.to + 1]?.type === PAWN && this._board[move.to + 1]?.color === them) {
        this._epSquare = epSquare;
        this._hash ^= this._epKey();
      } else {
        this._epSquare = EMPTY;
      }
    } else {
      this._epSquare = EMPTY;
    }
    if (move.piece === PAWN) {
      this._halfMoves = 0;
    } else if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
      this._halfMoves = 0;
    } else {
      this._halfMoves++;
    }
    if (us === BLACK) {
      this._moveNumber++;
    }
    this._turn = them;
    this._hash ^= SIDE_KEY;
  }
  undo() {
    const hash = this._hash;
    const move = this._undoMove();
    if (move) {
      const prettyMove = new Move(this, move);
      this._decPositionCount(hash);
      return prettyMove;
    }
    return null;
  }
  _undoMove() {
    const old = this._history.pop();
    if (old === void 0) {
      return null;
    }
    this._hash ^= this._epKey();
    this._hash ^= this._castlingKey();
    const move = old.move;
    this._kings = old.kings;
    this._turn = old.turn;
    this._castling = old.castling;
    this._epSquare = old.epSquare;
    this._halfMoves = old.halfMoves;
    this._moveNumber = old.moveNumber;
    this._hash ^= this._epKey();
    this._hash ^= this._castlingKey();
    this._hash ^= SIDE_KEY;
    const us = this._turn;
    const them = swapColor(us);
    if (move.flags & BITS.NULL_MOVE) {
      return move;
    }
    this._movePiece(move.to, move.from);
    if (move.piece) {
      this._clear(move.from);
      this._set(move.from, { type: move.piece, color: us });
    }
    if (move.captured) {
      if (move.flags & BITS.EP_CAPTURE) {
        let index;
        if (us === BLACK) {
          index = move.to - 16;
        } else {
          index = move.to + 16;
        }
        this._set(index, { type: PAWN, color: them });
      } else {
        this._set(move.to, { type: move.captured, color: them });
      }
    }
    if (move.flags & (BITS.KSIDE_CASTLE | BITS.QSIDE_CASTLE)) {
      let castlingTo, castlingFrom;
      if (move.flags & BITS.KSIDE_CASTLE) {
        castlingTo = move.to + 1;
        castlingFrom = move.to - 1;
      } else {
        castlingTo = move.to - 2;
        castlingFrom = move.to + 1;
      }
      this._movePiece(castlingFrom, castlingTo);
    }
    return move;
  }
  pgn({ newline = "\n", maxWidth = 0 } = {}) {
    const result = [];
    let headerExists = false;
    for (const i in this._header) {
      const headerTag = this._header[i];
      if (headerTag)
        result.push(`[${i} "${this._header[i]}"]` + newline);
      headerExists = true;
    }
    if (headerExists && this._history.length) {
      result.push(newline);
    }
    const appendComment = (moveString2) => {
      const comment = this._comments[this.fen()];
      if (typeof comment !== "undefined") {
        const delimiter = moveString2.length > 0 ? " " : "";
        moveString2 = `${moveString2}${delimiter}{${comment}}`;
      }
      return moveString2;
    };
    const reversedHistory = [];
    while (this._history.length > 0) {
      reversedHistory.push(this._undoMove());
    }
    const moves = [];
    let moveString = "";
    if (reversedHistory.length === 0) {
      moves.push(appendComment(""));
    }
    while (reversedHistory.length > 0) {
      moveString = appendComment(moveString);
      const move = reversedHistory.pop();
      if (!move) {
        break;
      }
      if (!this._history.length && move.color === "b") {
        const prefix = `${this._moveNumber}. ...`;
        moveString = moveString ? `${moveString} ${prefix}` : prefix;
      } else if (move.color === "w") {
        if (moveString.length) {
          moves.push(moveString);
        }
        moveString = this._moveNumber + ".";
      }
      moveString = moveString + " " + this._moveToSan(move, this._moves({ legal: true }));
      this._makeMove(move);
    }
    if (moveString.length) {
      moves.push(appendComment(moveString));
    }
    moves.push(this._header.Result || "*");
    if (maxWidth === 0) {
      return result.join("") + moves.join(" ");
    }
    const strip = function() {
      if (result.length > 0 && result[result.length - 1] === " ") {
        result.pop();
        return true;
      }
      return false;
    };
    const wrapComment = function(width, move) {
      for (const token of move.split(" ")) {
        if (!token) {
          continue;
        }
        if (width + token.length > maxWidth) {
          while (strip()) {
            width--;
          }
          result.push(newline);
          width = 0;
        }
        result.push(token);
        width += token.length;
        result.push(" ");
        width++;
      }
      if (strip()) {
        width--;
      }
      return width;
    };
    let currentWidth = 0;
    for (let i = 0; i < moves.length; i++) {
      if (currentWidth + moves[i].length > maxWidth) {
        if (moves[i].includes("{")) {
          currentWidth = wrapComment(currentWidth, moves[i]);
          continue;
        }
      }
      if (currentWidth + moves[i].length > maxWidth && i !== 0) {
        if (result[result.length - 1] === " ") {
          result.pop();
        }
        result.push(newline);
        currentWidth = 0;
      } else if (i !== 0) {
        result.push(" ");
        currentWidth++;
      }
      result.push(moves[i]);
      currentWidth += moves[i].length;
    }
    return result.join("");
  }
  /**
   * @deprecated Use `setHeader` and `getHeaders` instead. This method will return null header tags (which is not what you want)
   */
  header(...args) {
    for (let i = 0; i < args.length; i += 2) {
      if (typeof args[i] === "string" && typeof args[i + 1] === "string") {
        this._header[args[i]] = args[i + 1];
      }
    }
    return this._header;
  }
  // TODO: value validation per spec
  setHeader(key, value) {
    this._header[key] = value ?? SEVEN_TAG_ROSTER[key] ?? null;
    return this.getHeaders();
  }
  removeHeader(key) {
    if (key in this._header) {
      this._header[key] = SEVEN_TAG_ROSTER[key] || null;
      return true;
    }
    return false;
  }
  // return only non-null headers (omit placemarker nulls)
  getHeaders() {
    const nonNullHeaders = {};
    for (const [key, value] of Object.entries(this._header)) {
      if (value !== null) {
        nonNullHeaders[key] = value;
      }
    }
    return nonNullHeaders;
  }
  loadPgn(pgn2, { strict = false, newlineChar = "\r?\n" } = {}) {
    if (newlineChar !== "\r?\n") {
      pgn2 = pgn2.replace(new RegExp(newlineChar, "g"), "\n");
    }
    const parsedPgn = peg$parse(pgn2);
    this.reset();
    const headers = parsedPgn.headers;
    let fen = "";
    for (const key in headers) {
      if (key.toLowerCase() === "fen") {
        fen = headers[key];
      }
      this.header(key, headers[key]);
    }
    if (!strict) {
      if (fen) {
        this.load(fen, { preserveHeaders: true });
      }
    } else {
      if (headers["SetUp"] === "1") {
        if (!("FEN" in headers)) {
          throw new Error("Invalid PGN: FEN tag must be supplied with SetUp tag");
        }
        this.load(headers["FEN"], { preserveHeaders: true });
      }
    }
    let node2 = parsedPgn.root;
    while (node2) {
      if (node2.move) {
        const move = this._moveFromSan(node2.move, strict);
        if (move == null) {
          throw new Error(`Invalid move in PGN: ${node2.move}`);
        } else {
          this._makeMove(move);
          this._incPositionCount();
        }
      }
      if (node2.comment !== void 0) {
        this._comments[this.fen()] = node2.comment;
      }
      node2 = node2.variations[0];
    }
    const result = parsedPgn.result;
    if (result && Object.keys(this._header).length && this._header["Result"] !== result) {
      this.setHeader("Result", result);
    }
  }
  /*
   * Convert a move from 0x88 coordinates to Standard Algebraic Notation
   * (SAN)
   *
   * @param {boolean} strict Use the strict SAN parser. It will throw errors
   * on overly disambiguated moves (see below):
   *
   * r1bqkbnr/ppp2ppp/2n5/1B1pP3/4P3/8/PPPP2PP/RNBQK1NR b KQkq - 2 4
   * 4. ... Nge7 is overly disambiguated because the knight on c6 is pinned
   * 4. ... Ne7 is technically the valid SAN
   */
  _moveToSan(move, moves) {
    let output = "";
    if (move.flags & BITS.KSIDE_CASTLE) {
      output = "O-O";
    } else if (move.flags & BITS.QSIDE_CASTLE) {
      output = "O-O-O";
    } else if (move.flags & BITS.NULL_MOVE) {
      return SAN_NULLMOVE;
    } else {
      if (move.piece !== PAWN) {
        const disambiguator = getDisambiguator(move, moves);
        output += move.piece.toUpperCase() + disambiguator;
      }
      if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
        if (move.piece === PAWN) {
          output += algebraic(move.from)[0];
        }
        output += "x";
      }
      output += algebraic(move.to);
      if (move.promotion) {
        output += "=" + move.promotion.toUpperCase();
      }
    }
    this._makeMove(move);
    if (this.isCheck()) {
      if (this.isCheckmate()) {
        output += "#";
      } else {
        output += "+";
      }
    }
    this._undoMove();
    return output;
  }
  // convert a move from Standard Algebraic Notation (SAN) to 0x88 coordinates
  _moveFromSan(move, strict = false) {
    let cleanMove = strippedSan(move);
    if (!strict) {
      if (cleanMove === "0-0") {
        cleanMove = "O-O";
      } else if (cleanMove === "0-0-0") {
        cleanMove = "O-O-O";
      }
    }
    if (cleanMove == SAN_NULLMOVE) {
      const res = {
        color: this._turn,
        from: 0,
        to: 0,
        piece: "k",
        flags: BITS.NULL_MOVE
      };
      return res;
    }
    let pieceType = inferPieceType(cleanMove);
    let moves = this._moves({ legal: true, piece: pieceType });
    for (let i = 0, len = moves.length; i < len; i++) {
      if (cleanMove === strippedSan(this._moveToSan(moves[i], moves))) {
        return moves[i];
      }
    }
    if (strict) {
      return null;
    }
    let piece = void 0;
    let matches = void 0;
    let from = void 0;
    let to = void 0;
    let promotion = void 0;
    let overlyDisambiguated = false;
    matches = cleanMove.match(/([pnbrqkPNBRQK])?([a-h][1-8])x?-?([a-h][1-8])([qrbnQRBN])?/);
    if (matches) {
      piece = matches[1];
      from = matches[2];
      to = matches[3];
      promotion = matches[4];
      if (from.length == 1) {
        overlyDisambiguated = true;
      }
    } else {
      matches = cleanMove.match(/([pnbrqkPNBRQK])?([a-h]?[1-8]?)x?-?([a-h][1-8])([qrbnQRBN])?/);
      if (matches) {
        piece = matches[1];
        from = matches[2];
        to = matches[3];
        promotion = matches[4];
        if (from.length == 1) {
          overlyDisambiguated = true;
        }
      }
    }
    pieceType = inferPieceType(cleanMove);
    moves = this._moves({
      legal: true,
      piece: piece ? piece : pieceType
    });
    if (!to) {
      return null;
    }
    for (let i = 0, len = moves.length; i < len; i++) {
      if (!from) {
        if (cleanMove === strippedSan(this._moveToSan(moves[i], moves)).replace("x", "")) {
          return moves[i];
        }
      } else if ((!piece || piece.toLowerCase() == moves[i].piece) && Ox88[from] == moves[i].from && Ox88[to] == moves[i].to && (!promotion || promotion.toLowerCase() == moves[i].promotion)) {
        return moves[i];
      } else if (overlyDisambiguated) {
        const square = algebraic(moves[i].from);
        if ((!piece || piece.toLowerCase() == moves[i].piece) && Ox88[to] == moves[i].to && (from == square[0] || from == square[1]) && (!promotion || promotion.toLowerCase() == moves[i].promotion)) {
          return moves[i];
        }
      }
    }
    return null;
  }
  ascii() {
    let s = "   +------------------------+\n";
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      if (file(i) === 0) {
        s += " " + "87654321"[rank(i)] + " |";
      }
      if (this._board[i]) {
        const piece = this._board[i].type;
        const color = this._board[i].color;
        const symbol = color === WHITE ? piece.toUpperCase() : piece.toLowerCase();
        s += " " + symbol + " ";
      } else {
        s += " . ";
      }
      if (i + 1 & 136) {
        s += "|\n";
        i += 8;
      }
    }
    s += "   +------------------------+\n";
    s += "     a  b  c  d  e  f  g  h";
    return s;
  }
  perft(depth) {
    const moves = this._moves({ legal: false });
    let nodes = 0;
    const color = this._turn;
    for (let i = 0, len = moves.length; i < len; i++) {
      this._makeMove(moves[i]);
      if (!this._isKingAttacked(color)) {
        if (depth - 1 > 0) {
          nodes += this.perft(depth - 1);
        } else {
          nodes++;
        }
      }
      this._undoMove();
    }
    return nodes;
  }
  setTurn(color) {
    if (this._turn == color) {
      return false;
    }
    this.move("--");
    return true;
  }
  turn() {
    return this._turn;
  }
  board() {
    const output = [];
    let row = [];
    for (let i = Ox88.a8; i <= Ox88.h1; i++) {
      if (this._board[i] == null) {
        row.push(null);
      } else {
        row.push({
          square: algebraic(i),
          type: this._board[i].type,
          color: this._board[i].color
        });
      }
      if (i + 1 & 136) {
        output.push(row);
        row = [];
        i += 8;
      }
    }
    return output;
  }
  squareColor(square) {
    if (square in Ox88) {
      const sq = Ox88[square];
      return (rank(sq) + file(sq)) % 2 === 0 ? "light" : "dark";
    }
    return null;
  }
  history({ verbose = false } = {}) {
    const reversedHistory = [];
    const moveHistory = [];
    while (this._history.length > 0) {
      reversedHistory.push(this._undoMove());
    }
    while (true) {
      const move = reversedHistory.pop();
      if (!move) {
        break;
      }
      if (verbose) {
        moveHistory.push(new Move(this, move));
      } else {
        moveHistory.push(this._moveToSan(move, this._moves()));
      }
      this._makeMove(move);
    }
    return moveHistory;
  }
  /*
   * Keeps track of position occurrence counts for the purpose of repetition
   * checking. Old positions are removed from the map if their counts are reduced to 0.
   */
  _getPositionCount(hash) {
    return this._positionCount.get(hash) ?? 0;
  }
  _incPositionCount() {
    this._positionCount.set(this._hash, (this._positionCount.get(this._hash) ?? 0) + 1);
  }
  _decPositionCount(hash) {
    const currentCount = this._positionCount.get(hash) ?? 0;
    if (currentCount === 1) {
      this._positionCount.delete(hash);
    } else {
      this._positionCount.set(hash, currentCount - 1);
    }
  }
  _pruneComments() {
    const reversedHistory = [];
    const currentComments = {};
    const copyComment = (fen) => {
      if (fen in this._comments) {
        currentComments[fen] = this._comments[fen];
      }
    };
    while (this._history.length > 0) {
      reversedHistory.push(this._undoMove());
    }
    copyComment(this.fen());
    while (true) {
      const move = reversedHistory.pop();
      if (!move) {
        break;
      }
      this._makeMove(move);
      copyComment(this.fen());
    }
    this._comments = currentComments;
  }
  getComment() {
    return this._comments[this.fen()];
  }
  setComment(comment) {
    this._comments[this.fen()] = comment.replace("{", "[").replace("}", "]");
  }
  /**
   * @deprecated Renamed to `removeComment` for consistency
   */
  deleteComment() {
    return this.removeComment();
  }
  removeComment() {
    const comment = this._comments[this.fen()];
    delete this._comments[this.fen()];
    return comment;
  }
  getComments() {
    this._pruneComments();
    return Object.keys(this._comments).map((fen) => {
      return { fen, comment: this._comments[fen] };
    });
  }
  /**
   * @deprecated Renamed to `removeComments` for consistency
   */
  deleteComments() {
    return this.removeComments();
  }
  removeComments() {
    this._pruneComments();
    return Object.keys(this._comments).map((fen) => {
      const comment = this._comments[fen];
      delete this._comments[fen];
      return { fen, comment };
    });
  }
  setCastlingRights(color, rights) {
    for (const side of [KING, QUEEN]) {
      if (rights[side] !== void 0) {
        if (rights[side]) {
          this._castling[color] |= SIDES[side];
        } else {
          this._castling[color] &= ~SIDES[side];
        }
      }
    }
    this._updateCastlingRights();
    const result = this.getCastlingRights(color);
    return (rights[KING] === void 0 || rights[KING] === result[KING]) && (rights[QUEEN] === void 0 || rights[QUEEN] === result[QUEEN]);
  }
  getCastlingRights(color) {
    return {
      [KING]: (this._castling[color] & SIDES[KING]) !== 0,
      [QUEEN]: (this._castling[color] & SIDES[QUEEN]) !== 0
    };
  }
  moveNumber() {
    return this._moveNumber;
  }
};

// games/engine.mjs
var STANDARD_CHESS_FEN = new Chess().fen();
var chessFrom = (value) => value instanceof Chess ? value : value?.game;
function createChessGame(fen) {
  const initialFen = fen || STANDARD_CHESS_FEN;
  const chess = new Chess(initialFen);
  return {
    version: 1,
    initialFen,
    game: chess,
    snapshot: () => ({
      fen: chess.fen(),
      turn: chess.turn(),
      over: chess.isGameOver(),
      check: chess.isCheck(),
      checkmate: chess.isCheckmate(),
      draw: chess.isDraw(),
      stalemate: chess.isStalemate(),
      insufficientMaterial: chess.isInsufficientMaterial(),
      repetition: chess.isThreefoldRepetition(),
      halfMoves: chess.isDrawByFiftyMoves()
    })
  };
}
function applyChessMove(session, move) {
  const game = chessFrom(session);
  if (!(game instanceof Chess)) return { ok: false, error: "invalid_game" };
  if (game.isCheckmate() || game.isStalemate() || game.isInsufficientMaterial()) {
    return { ok: false, error: "game_over" };
  }
  try {
    const result = game.move(move);
    return {
      ok: true,
      move: result,
      state: {
        fen: game.fen(),
        turn: game.turn(),
        over: game.isGameOver(),
        check: game.isCheck(),
        checkmate: game.isCheckmate(),
        draw: game.isDraw(),
        stalemate: game.isStalemate()
      }
    };
  } catch {
    return { ok: false, error: "illegal_move" };
  }
}
function serializeChessGame(session) {
  const game = chessFrom(session);
  if (!(game instanceof Chess)) throw new Error("invalid_game");
  return {
    version: 1,
    initialFen: session instanceof Chess ? STANDARD_CHESS_FEN : session.initialFen,
    moves: game.history(),
    fen: game.fen()
  };
}
function restoreChessGame(data) {
  if (!data || data.version !== 1 || typeof data.initialFen !== "string" || !Array.isArray(data.moves) || data.moves.some((move) => typeof move !== "string")) {
    throw new Error("invalid_chess_save");
  }
  const session = createChessGame(data.initialFen);
  for (const move of data.moves) session.game.move(move);
  if (session.game.fen() !== data.fen) throw new Error("chess_save_integrity_error");
  return session;
}
var COLORS = ["red", "yellow", "green", "blue"];
var makeDeck = () => COLORS.flatMap(
  (color) => [{ color, type: "0" }, ...["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "draw2"].flatMap((type) => [{ color, type }, { color, type }])]
).concat(
  Array.from({ length: 4 }, () => ({ color: null, type: "wild" })),
  Array.from({ length: 4 }, () => ({ color: null, type: "wild4" }))
);
function secureIndex(max) {
  if (max <= 1) return 0;
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject?.getRandomValues) throw new Error("secure_random_unavailable");
  const range = 4294967296;
  const limit = range - range % max;
  const word = new Uint32Array(1);
  do {
    cryptoObject.getRandomValues(word);
  } while (word[0] >= limit);
  return word[0] % max;
}
var shuffled = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureIndex(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
var nextIndex = (g, steps = 1) => (g.current + g.direction * steps + g.players.length * 2) % g.players.length;
var advance = (g, steps = 1) => {
  g.current = nextIndex(g, steps);
  return g.players[g.current];
};
var topCard = (g) => g.discard[g.discard.length - 1];
var canPlay = (card, top, color) => card.type === "wild" || card.type === "wild4" || card.color === color || card.type === top.type;
function refill(g) {
  if (g.drawPile.length) return;
  if (g.discard.length <= 1) return;
  const top = g.discard.pop();
  g.drawPile = shuffled(g.discard);
  g.discard = [top];
}
function drawCards(g, id, count) {
  const hand = g.hands[id];
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    refill(g);
    if (!g.drawPile.length) break;
    hand.push(g.drawPile.pop());
    drawn++;
  }
  return drawn;
}
function expireUnoWindow(g) {
  if (g.unoPending && g.unoPending !== g.players[g.current]) g.unoPending = null;
}
function hasPlayableCard(g, id) {
  return g.hands[id].some((card) => canPlay(card, topCard(g), g.color));
}
function createUnoGame(playerIds) {
  if (!Array.isArray(playerIds) || playerIds.length < 2 || playerIds.length > 4 || playerIds.some((id) => typeof id !== "string" || !id.trim()) || new Set(playerIds).size !== playerIds.length) {
    throw new Error("players_must_be_2_to_4_unique_strings");
  }
  const deck = shuffled(makeDeck());
  const hands = Object.fromEntries(playerIds.map((id) => [id, deck.splice(0, 7)]));
  const openingIndex = deck.findIndex((card) => /^[0-9]$/.test(card.type));
  if (openingIndex < 0) throw new Error("opening_number_card_unavailable");
  [deck[0], deck[openingIndex]] = [deck[openingIndex], deck[0]];
  const top = deck.shift();
  return {
    version: 1,
    players: [...playerIds],
    hands,
    drawPile: deck,
    discard: [top],
    current: 0,
    direction: 1,
    color: top.color,
    pending: null,
    unoPending: null,
    winner: null,
    drawn: null
  };
}
function unoLegalMoves(g, id) {
  if (!g || !g.hands?.[id]) return [];
  const moves = [];
  if (g.unoPending === id && g.hands[id].length === 1 && !g.winner) moves.push({ type: "callUno" });
  if (g.unoPending && g.unoPending !== id && !g.winner) moves.push({ type: "catchUno" });
  if (g.pending?.kind === "challenge" && g.pending.target === id) return [...moves, { type: "challenge" }, { type: "accept" }];
  if (g.pending?.kind === "draw" && g.pending.target === id) return [...moves, { type: "accept" }];
  if (g.winner) return moves;
  if (g.players[g.current] !== id) return moves;
  const hand = g.hands[id];
  if (g.drawn === id) {
    const index = hand.length - 1;
    return canPlay(hand[index], topCard(g), g.color) ? [...moves, { type: "play", index }, { type: "pass" }] : [...moves, { type: "pass" }];
  }
  const playable = hand.map(
    (card, index) => canPlay(card, topCard(g), g.color) ? { type: "play", index } : null
  ).filter(Boolean);
  return playable.length ? [...moves, ...playable] : [...moves, { type: "draw" }];
}
function unoAction(g, id, action) {
  if (!g || !action || typeof action.type !== "string") return { ok: false, error: "invalid_action" };
  if (g.winner && !(g.pending && g.pending.target === id && ["draw", "challenge"].includes(g.pending.kind))) return { ok: false, error: "game_over" };
  if (!g.hands?.[id]) return { ok: false, error: "unknown_player" };
  if (action.type === "callUno") {
    if (g.unoPending !== id || g.hands[id].length !== 1) return { ok: false, error: "uno_not_available" };
    g.unoPending = null;
    return { ok: true };
  }
  if (action.type === "catchUno") {
    if (!g.unoPending || g.unoPending === id) return { ok: false, error: "uno_catch_unavailable" };
    const offender = g.unoPending;
    drawCards(g, offender, 2);
    g.unoPending = null;
    return { ok: true, penalized: offender, count: 2 };
  }
  if (g.players[g.current] !== id) return { ok: false, error: "out_of_turn" };
  const hand = g.hands[id];
  if (g.pending) {
    if (g.pending.target !== id) return { ok: false, error: "pending_target_mismatch" };
    if (g.pending.kind === "draw") {
      if (action.type !== "accept") return { ok: false, error: "stacking_not_allowed" };
      const count = g.pending.count;
      g.pending = null;
      expireUnoWindow(g);
      drawCards(g, id, count);
      advance(g);
      g.drawn = null;
      return { ok: true, drew: count, winner: g.winner || void 0 };
    }
    if (g.pending.kind === "challenge") {
      if (action.type !== "challenge" && action.type !== "accept") return { ok: false, error: "challenge_or_accept_required" };
      const pending = g.pending;
      g.pending = null;
      expireUnoWindow(g);
      if (action.type === "challenge" && pending.illegal) {
        drawCards(g, pending.actor, 4);
        g.winner = null;
        g.winner = null;
        g.current = g.players.indexOf(pending.actor);
        g.drawn = null;
        return { ok: true, challenge: "successful", penalized: pending.actor, drew: 4 };
      }
      const penalty = action.type === "challenge" ? 6 : 4;
      drawCards(g, id, penalty);
      advance(g);
      g.drawn = null;
      return { ok: true, challenge: action.type === "challenge" ? "failed" : "not_attempted", drew: penalty, winner: g.winner || void 0 };
    }
    return { ok: false, error: "unknown_pending_action" };
  }
  if (action.type === "draw") {
    if (g.drawn === id) return { ok: false, error: "already_drew" };
    if (hasPlayableCard(g, id)) return { ok: false, error: "playable_card_available" };
    expireUnoWindow(g);
    const count = drawCards(g, id, 1);
    if (!count) {
      advance(g);
      return { ok: true, drew: 0, deck_empty: true };
    }
    const card2 = hand[hand.length - 1];
    if (canPlay(card2, topCard(g), g.color)) {
      g.drawn = id;
      return { ok: true, drew: 1, playable: true };
    }
    advance(g);
    g.drawn = null;
    return { ok: true, drew: 1, playable: false };
  }
  if (action.type === "pass") {
    if (g.drawn !== id) return { ok: false, error: "pass_not_available" };
    expireUnoWindow(g);
    advance(g);
    g.drawn = null;
    return { ok: true };
  }
  if (action.type !== "play" || !Number.isInteger(action.index) || action.index < 0 || action.index >= hand.length) return { ok: false, error: "invalid_action" };
  if (g.drawn === id && action.index !== hand.length - 1) return { ok: false, error: "must_play_drawn_card" };
  const card = hand[action.index];
  const previousColor = g.color;
  if (!canPlay(card, topCard(g), g.color)) return { ok: false, error: "illegal_card" };
  if ((card.type === "wild" || card.type === "wild4") && !COLORS.includes(action.color)) {
    return { ok: false, error: "choose_color" };
  }
  expireUnoWindow(g);
  hand.splice(action.index, 1);
  g.discard.push(card);
  g.color = card.color || action.color;
  g.drawn = null;
  const emptiedHand = hand.length === 0;
  if (hand.length === 1) g.unoPending = id;
  if (emptiedHand) {
    g.winner = id;
    g.unoPending = null;
  }
  if (card.type === "skip") {
    advance(g, 2);
  } else if (card.type === "reverse") {
    g.direction *= -1;
    advance(g, g.players.length === 2 ? 2 : 1);
  } else if (card.type === "draw2") {
    const target = advance(g);
    g.pending = { kind: "draw", actor: id, target, count: 2 };
    if (emptiedHand) g.winner = id;
  } else if (card.type === "wild4") {
    const target = advance(g);
    const illegal = hand.some((candidate) => candidate.color === previousColor);
    g.pending = { kind: "challenge", actor: id, target, illegal, count: 4 };
    if (emptiedHand) g.winner = id;
  } else {
    if (emptiedHand) {
      g.winner = id;
      g.unoPending = null;
      return { ok: true, winner: id };
    }
    advance(g);
  }
  return { ok: true, unoRequired: hand.length === 1, winner: g.winner || void 0 };
}

// backend/worker.js
var V = "0.4.0";
var H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Content-Type,Authorization", "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
var out = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: H });
var now = () => Math.floor(Date.now() / 1e3);
var uid = () => crypto.randomUUID();
var hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
async function sha(s) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}
async function user(req, e) {
  const h = req.headers.get("Authorization") || "";
  if (!h.startsWith("Bearer ")) return null;
  const t = h.slice(7);
  const a = await e.PLAYHUB_DB.prepare("SELECT u.id,p.display_name,u.role,u.moderation_status FROM auth_sessions s JOIN users u ON u.id=s.user_id LEFT JOIN profiles p ON p.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?").bind(await sha(t), now()).first();
  if (!a || a.moderation_status === "banned") return null;
  await e.PLAYHUB_DB.prepare("UPDATE users SET last_seen_at=? WHERE id=?").bind(new Date().toISOString(), a.id).run();
  return a;
}
async function read(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
async function tg(env, method, payload) {
  const r = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/" + method, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const d = await r.json();
  if (!r.ok || !d.ok) throw new Error("Telegram API request failed: " + method);
  return d.result;
}
async function tgReply(env, chatId, text) {
  return tg(env, "sendMessage", { chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: "\u0628\u0627\u0632\u06A9\u0631\u062F\u0646 PlayHub", url: "https://seiedh51214-creator.github.io/PlayHub/" }]] } });
}

async function phHmac(v,s){if(typeof s!=="string"||s.length<32)throw new Error("auth_secret_missing_or_weak");const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(s),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(v)));}
async function phSha(v){return hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)));}
function phEqual(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
function phToken(b){let x="";for(const n of b)x+=String.fromCharCode(n);return btoa(x).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");}

function phNormalizeRequestedIranPhone(value) {
  if (typeof value !== "string") return null;
  const digits = value.replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
    .replace(/[\s()-]/g, "");
  let normalized = digits;
  if (/^09\d{9}$/.test(digits)) normalized = "+98" + digits.slice(1);
  else if (/^989\d{9}$/.test(digits)) normalized = "+" + digits;
  else if (/^00989\d{9}$/.test(digits)) normalized = "+" + digits.slice(2);
  return /^\+989\d{9}$/.test(normalized) ? normalized : null;
}
async function phCreateTelegramLoginRequest(req, e) {
  const body = await read(req);
  const phone = phNormalizeRequestedIranPhone(body?.phone);
  if (!phone) return out({ error: "invalid_iran_mobile" }, 400);
  if (!e.TELEGRAM_BOT_TOKEN) return out({ error: "telegram_bot_not_configured" }, 503);
  const db = e.PLAYHUB_DB, n = now(), secret = e.OTP_HMAC_SECRET, phoneSecret = e.PHONE_HASH_SECRET;
  if (typeof secret !== "string" || secret.length < 32 || typeof phoneSecret !== "string" || phoneSecret.length < 32)
    return out({ error: "auth_secret_missing_or_weak" }, 503);
  const ip = req.headers.get("CF-Connecting-IP") || "unknown";
  const ipKey = await phHmac("request-hour:" + ip, secret), windowStart = Math.floor(n / 3600) * 3600;
  const rate = await db.prepare("INSERT INTO auth_login_rate_limits(bucket_key,window_start,attempts,updated_at) VALUES(?,?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN auth_login_rate_limits.window_start=excluded.window_start THEN auth_login_rate_limits.attempts+1 ELSE 1 END,window_start=excluded.window_start,updated_at=excluded.updated_at RETURNING attempts").bind(ipKey, windowStart, n).first();
  if ((rate?.attempts || 0) > 5) return out({ error: "too_many_requests" }, 429);
  const me = await tg(e, "getMe", {});
  const random = new Uint8Array(32); crypto.getRandomValues(random);
  const payload = phToken(random), requestHash = await phSha(payload);
  const phoneHash = await phHmac("phone:" + phone, phoneSecret);
  await db.prepare("INSERT INTO telegram_login_requests(request_hash,phone_hash,expires_at,created_at) VALUES(?,?,?,?)")
    .bind(requestHash, phoneHash, n + 600, n).run();
  return out({ botUrl: "https://t.me/" + me.username + "?start=ph_" + payload, expiresIn: 600 });
}
async function phHandleTelegramUpdate(update, e) {
  const m = update?.message;
  if (!m || m.chat?.type !== "private") return;
  if (m.contact) {
    const sender = m.from?.id, c = m.contact;
    if (sender == null || !c?.user_id || String(c.user_id) !== String(sender)) {
      await tg(e, "sendMessage", { chat_id: m.chat.id, text: "برای امنیت، فقط شمارهٔ خودت را با دکمهٔ رسمی تلگرام ارسال کن.", reply_markup: { remove_keyboard: true } });
      return;
    }
    const phone = phNormalizeRequestedIranPhone(String(c.phone_number || ""));
    if (!phone) {
      await tg(e, "sendMessage", { chat_id: m.chat.id, text: "شمارهٔ ارسال‌شده معتبر نیست. شماره را با قالب ایران و از دکمهٔ اشتراک‌گذاری تلگرام بفرست.", reply_markup: { remove_keyboard: true } });
      return;
    }
    const db = e.PLAYHUB_DB, n = now(), tid = String(sender);
    const phoneHash = await phHmac("phone:" + phone, e.PHONE_HASH_SECRET);
    const pending = await db.prepare("SELECT request_hash,phone_hash FROM telegram_login_requests WHERE telegram_user_id=? AND consumed_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(tid, n).first();
    if (!pending) {
      await tg(e, "sendMessage", { chat_id: m.chat.id, text: "درخواست ورود پیدا نشد یا منقضی شده است. ابتدا در سایت یا اپ PlayHub شماره‌ات را وارد کن و دکمهٔ ورود به ربات را بزن.", reply_markup: { remove_keyboard: true } });
      return;
    }
    if (pending.phone_hash !== phoneHash) {
      await tg(e, "sendMessage", { chat_id: m.chat.id, text: "این شماره با شماره‌ای که در PlayHub وارد کرده‌ای مطابقت ندارد. دوباره درخواست ورود بده و همان شماره را تأیید کن.", reply_markup: { remove_keyboard: true } });
      return;
    }
    await phIssueTelegramCode(m, e);
    await db.prepare("UPDATE telegram_login_requests SET consumed_at=? WHERE request_hash=? AND consumed_at IS NULL").bind(n, pending.request_hash).run();
    return;
  }
  const text = typeof m.text === "string" ? m.text.trim() : "";
  const match = text.match(/^\/(?:start|login)(?:@\w+)?(?:\s+(\S+))?/i);
  if (!match) return;
  const raw = match[1] || "";
  const payload = raw.startsWith("ph_") ? raw.slice(3) : "";
  if (!payload) {
    await tg(e, "sendMessage", { chat_id: m.chat.id, text: "برای ورود به PlayHub ابتدا شماره را در سایت یا اپ وارد کن و سپس دکمهٔ «ورود به ربات و دریافت کد» را بزن.", reply_markup: { remove_keyboard: true } });
    return;
  }
  const db = e.PLAYHUB_DB, n = now(), requestHash = await phSha(payload);
  const pending = await db.prepare("SELECT request_hash FROM telegram_login_requests WHERE request_hash=? AND consumed_at IS NULL AND expires_at>?").bind(requestHash, n).first();
  if (!pending) {
    await tg(e, "sendMessage", { chat_id: m.chat.id, text: "لینک ورود معتبر نیست یا منقضی شده است. دوباره از سایت یا اپ PlayHub درخواست ورود بده.", reply_markup: { remove_keyboard: true } });
    return;
  }
  await db.prepare("UPDATE telegram_login_requests SET telegram_user_id=? WHERE request_hash=? AND consumed_at IS NULL AND expires_at>?").bind(String(m.from.id), requestHash, n).run();
  await tg(e, "sendMessage", { chat_id: m.chat.id, text: "درخواست ورود PlayHub پیدا شد. حالا شمارهٔ موبایلی را که در سایت یا اپ وارد کردی، با دکمهٔ زیر تأیید و به اشتراک بگذار.", reply_markup: { keyboard: [[{ text: "تأیید و اشتراک‌گذاری شماره", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
}

async function phIssueTelegramCode(m,e){
 const sender=m?.from?.id,c=m?.contact;
 if(m?.chat?.type!=="private"||sender==null||!c?.user_id||String(c.user_id)!==String(sender)){await tg(e,"sendMessage",{chat_id:m.chat.id,text:"برای ورود، فقط شماره تلفن خودت را با دکمه رسمی اشتراک‌گذاری شماره ارسال کن.",reply_markup:{remove_keyboard:true}});return;}
 const phone=phNormalizeRequestedIranPhone(String(c.phone_number||""));
 if(!/^\+[1-9]\d{7,14}$/.test(phone)){await tg(e,"sendMessage",{chat_id:m.chat.id,text:"شماره تلفن معتبر نیست. لطفاً شماره را از دکمه اشتراک‌گذاری تلگرام بفرست.",reply_markup:{remove_keyboard:true}});return;}
 const db=e.PLAYHUB_DB,n=now(),tid=String(sender),ph=await phHmac("phone:"+phone,e.PHONE_HASH_SECRET);
 const linked=await db.prepare("SELECT id FROM users WHERE phone_hash=? AND COALESCE(telegram_user_id,'')<>? LIMIT 1").bind(ph,tid).first();
 if(linked){await tg(e,"sendMessage",{chat_id:m.chat.id,text:"این شماره قبلاً به حساب دیگری متصل شده است. برای بررسی از پشتیبانی PlayHub کمک بگیر.",reply_markup:{remove_keyboard:true}});return;}
 const recent=await db.prepare("SELECT COUNT(*) AS n,MAX(created_at) AS last_at FROM otp_challenges WHERE telegram_user_id=? AND created_at>?").bind(tid,n-600).first();
 if((recent?.n||0)>=3||(recent?.last_at&&n-recent.last_at<30)){await tg(e,"sendMessage",{chat_id:m.chat.id,text:"درخواست کد محدود شده است. کمی صبر کن و دوباره تلاش کن.",reply_markup:{remove_keyboard:true}});return;}
 let w=new Uint32Array(1);do{crypto.getRandomValues(w);}while(w[0]>=4200000000);
 const code=String(w[0]%100000000).padStart(8,"0"),ch=await phHmac(code,e.OTP_HMAC_SECRET),id=uid();
 const collision=await db.prepare("SELECT id FROM otp_challenges WHERE code_hash=? AND consumed_at IS NULL AND expires_at>? LIMIT 1").bind(ch,n).first();if(collision)throw new Error("otp_collision_retry");
 await db.prepare("INSERT INTO otp_challenges(id,phone_hash,telegram_user_id,code_hash,expires_at,attempts,consumed_at,created_at,last_sent_at) VALUES(?,?,?,?,?,0,NULL,?,?)").bind(id,ph,tid,ch,n+120,n,n).run();
 try{await tg(e,"sendMessage",{chat_id:m.chat.id,text:"کد ورود PlayHub: "+code+"\n\nاین کد تا ۲ دقیقه معتبر است و فقط یک‌بار استفاده می‌شود. آن را فقط در سایت یا اپ PlayHub وارد کن.",reply_markup:{remove_keyboard:true}});}
 catch(err){await db.prepare("UPDATE otp_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL").bind(n,id).run();throw err;}
}
async function phVerifyTelegramCode(req,e){
 const b=await read(req),code=typeof b?.code==="string"?b.code:"";if(!/^\d{8}$/.test(code))return out({error:"کد نامعتبر یا منقضی شده است."},400);
 const db=e.PLAYHUB_DB,n=now(),ip=req.headers.get("CF-Connecting-IP")||"unknown",s=e.OTP_HMAC_SECRET,mi=Math.floor(n/60)*60,hr=Math.floor(n/3600)*3600;
 const mk=await phHmac("verify-minute:"+ip,s),hk=await phHmac("verify-hour:"+ip,s);
 const rate=(k,t)=>db.prepare("INSERT INTO auth_login_rate_limits(bucket_key,window_start,attempts,updated_at) VALUES(?,?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN auth_login_rate_limits.window_start=excluded.window_start THEN auth_login_rate_limits.attempts+1 ELSE 1 END,window_start=excluded.window_start,updated_at=excluded.updated_at RETURNING attempts").bind(k,t,n).first();
 const [mr,hrw]=await Promise.all([rate(mk,mi),rate(hk,hr)]);if((mr?.attempts||0)>8||(hrw?.attempts||0)>30)return out({error:"تعداد تلاش‌ها بیش از حد مجاز است. کمی بعد دوباره امتحان کن."},429);
 const hash=await phHmac(code,s),c=await db.prepare("SELECT id,phone_hash,telegram_user_id,code_hash,expires_at,attempts FROM otp_challenges WHERE code_hash=? AND consumed_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(hash,n).first();
 if(!c||c.attempts>=5)return out({error:"کد نامعتبر یا منقضی شده است."},401);
 const linked=await db.prepare("SELECT id FROM users WHERE phone_hash=? AND COALESCE(telegram_user_id,'')<>? LIMIT 1").bind(c.phone_hash,c.telegram_user_id).first();if(linked)return out({error:"این شماره به حساب دیگری متصل است."},409);
 const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);const token=phToken(bytes),tokenHash=await phSha(token),exp=n+2592000;
 const mb=new Uint32Array(1);crypto.getRandomValues(mb);const marker=n*1000000+(mb[0]%1000000),name=(typeof b.displayName==="string"?b.displayName.trim().slice(0,24):"")||"کاربر PlayHub",stamp=new Date().toISOString();
 const adminPhone=phNormalizeRequestedIranPhone(e.PLAYHUB_ADMIN_PHONE||"");const adminHash=adminPhone?await phHmac("phone:"+adminPhone,e.PHONE_HASH_SECRET):"";const role=adminHash&&phEqual(c.phone_hash,adminHash)?"admin":"user";
 const rs=await db.batch([
 db.prepare("UPDATE otp_challenges SET consumed_at=? WHERE id=? AND code_hash=? AND consumed_at IS NULL AND expires_at>? AND attempts<5").bind(marker,c.id,hash,n),
 db.prepare("INSERT INTO users(id,provider,provider_user_id,created_at,last_seen_at,phone_hash,telegram_user_id,role) SELECT ?,'telegram',?,?,?,?,?,? WHERE changes()=1 ON CONFLICT(provider,provider_user_id) DO UPDATE SET last_seen_at=excluded.last_seen_at,phone_hash=excluded.phone_hash,telegram_user_id=excluded.telegram_user_id,role=excluded.role").bind(uid(),c.telegram_user_id,stamp,stamp,c.phone_hash,c.telegram_user_id,role),
 db.prepare("INSERT INTO profiles(user_id,display_name,locale,created_at,updated_at) SELECT id,?,'fa',?,? FROM users WHERE provider='telegram' AND provider_user_id=? AND EXISTS(SELECT 1 FROM otp_challenges WHERE id=? AND consumed_at=?) ON CONFLICT(user_id) DO UPDATE SET display_name=CASE WHEN profiles.display_name='کاربر PlayHub' THEN excluded.display_name ELSE profiles.display_name END,updated_at=excluded.updated_at").bind(name,stamp,stamp,c.telegram_user_id,c.id,marker),
 db.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at,created_at) SELECT ?,id,?,? FROM users WHERE provider='telegram' AND provider_user_id=? AND EXISTS(SELECT 1 FROM otp_challenges WHERE id=? AND consumed_at=?)").bind(tokenHash,exp,n,c.telegram_user_id,c.id,marker)
 ]);
 if((rs?.[0]?.meta?.changes||0)!==1||(rs?.[3]?.meta?.changes||0)!==1)return out({error:"کد نامعتبر یا قبلاً استفاده شده است."},401);
 const u=await db.prepare("SELECT users.id,users.role,users.moderation_status,profiles.display_name FROM users LEFT JOIN profiles ON profiles.user_id=users.id WHERE users.provider='telegram' AND users.provider_user_id=? LIMIT 1").bind(c.telegram_user_id).first();
 return out({accessToken:token,expiresIn:2592000,user:{id:u.id,displayName:u.display_name||name,provider:"telegram",role:u.role||"user",moderationStatus:u.moderation_status||"active"}});
}

var worker_default = { async fetch(req, e, ctx) {
  let u = new URL(req.url), p = u.pathname;
  if (req.method === "GET" && p === "/download/android") {
    const cacheKey = new Request("https://playhub-download-cache.invalid/PlayHub.apk");
    const hasRange = req.headers.has("Range");
    if (!hasRange) { const cached = await caches.default.match(cacheKey); if (cached) return cached; }
    const upstreamHeaders = new Headers();
    if (hasRange) upstreamHeaders.set("Range", req.headers.get("Range"));
    const upstream = await fetch("https://github.com/seiedh51214-creator/PlayHub/releases/latest/download/PlayHub.apk", { headers: upstreamHeaders, redirect: "follow" });
    if (!upstream.ok && upstream.status !== 206) return new Response("APK download is temporarily unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
    const headers = new Headers(upstream.headers);
    headers.set("Content-Type", "application/vnd.android.package-archive");
    headers.set("Content-Disposition", 'attachment; filename="PlayHub.apk"');
    headers.set("X-Content-Type-Options", "nosniff");
    if (!hasRange) headers.set("Cache-Control", "public, max-age=3600, s-maxage=604800");
    const response = new Response(upstream.body, { status: upstream.status, headers });
    if (!hasRange && upstream.status === 200) ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
    return response;
  }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  try {
    if (req.method === "GET" && p === "/") return out({ service: "playhub-api", version: V, api: "/api/v1", health: "/health" });
    if (req.method === "GET" && p === "/health") {
      let x = await e.PLAYHUB_DB.prepare("SELECT 1 ok").first();
      return out({ status: x?.ok === 1 ? "ok" : "degraded", service: "playhub-api", version: V, database: x?.ok === 1 ? "connected" : "unavailable", realtime: "enabled" });
    }
    if (req.method === "GET" && p === "/api/v1/status") return out({ version: V, guestAuth: true, rooms: true, websocket: true, telegramWebhook: true, telegramAuth: true, gameRules: { uno: true, chess: true } });
    if (req.method === "POST" && p === "/api/v1/auth/telegram/request") return await phCreateTelegramLoginRequest(req, e);
    if (req.method === "GET" && p === "/api/v1/auth/telegram/info") { if (!e.TELEGRAM_BOT_TOKEN) return out({ error: "Telegram is not configured" }, 503); const me = await tg(e, "getMe", {}); return out({ botUrl: "https://t.me/" + me.username }); }
    if (req.method === "GET" && p === "/api/v1/games") return out({ games: [{ id: "uno", minPlayers: 2, maxPlayers: 4 }, { id: "chess", minPlayers: 2, maxPlayers: 2 }] });
    if (req.method === "POST" && p === "/api/v1/auth/guest") {
      let b = await read(req);
      if (!b) return out({ error: "Invalid JSON" }, 400);
      let id = uid(), t = now(), token = hex(crypto.getRandomValues(new Uint8Array(32))), name = String(b.displayName || "Guest").trim().slice(0, 24) || "Guest";
      await e.PLAYHUB_DB.prepare("INSERT INTO users(id,provider,provider_user_id,created_at,last_seen_at) VALUES(?,?,?,?,?)").bind(id, "guest", id, t, t).run();
      await e.PLAYHUB_DB.prepare("INSERT INTO profiles(user_id,display_name,locale,created_at,updated_at) VALUES(?,?,'fa',?,?)").bind(id, name, t, t).run();
      await e.PLAYHUB_DB.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await sha(token), id, t + 2592e3, t).run();
      return out({ user: { id, displayName: name }, accessToken: token, expiresIn: 2592e3 }, 201);
    }
    if (req.method === "POST" && p === "/api/v1/auth/telegram/verify") return await phVerifyTelegramCode(req, e);
    if (p === "/api/v1/admin/overview" && req.method === "GET") {
      const a = await user(req,e); if(!a)return out({error:"Unauthorized"},401); if(a.role!=="admin")return out({error:"Forbidden"},403);
      const db=e.PLAYHUB_DB, activeCutoff=new Date(Date.now()-5*60*1000).toISOString();
      const [total,guests,bots,recent,playing,rooms,reports,support]=await Promise.all([
        db.prepare("SELECT COUNT(*) n FROM users WHERE provider='telegram' AND phone_hash IS NOT NULL AND phone_hash<>''").first(),
        db.prepare("SELECT COUNT(*) n FROM users WHERE provider='guest'").first(),
        db.prepare("SELECT COUNT(*) n FROM users WHERE provider='bot'").first(),
        db.prepare("SELECT COUNT(*) n FROM users WHERE provider='telegram' AND phone_hash IS NOT NULL AND phone_hash<>'' AND last_seen_at>=?").bind(activeCutoff).first(),
        db.prepare("SELECT COUNT(DISTINCT rp.user_id) n FROM room_players rp JOIN rooms r ON r.id=rp.room_id JOIN users u ON u.id=rp.user_id AND u.provider='telegram' AND u.phone_hash IS NOT NULL AND u.phone_hash<>'' WHERE r.status='active'").first(),
        db.prepare("SELECT COUNT(*) n FROM rooms WHERE status='active'").first(),
        db.prepare("SELECT COUNT(*) n FROM player_reports WHERE status IN ('open','reviewing')").first(),
        db.prepare("SELECT COUNT(*) n FROM support_requests WHERE status IN ('open','in_progress')").first()
      ]);
      return out({stats:{registeredUsers:total?.n||0,guestAccounts:guests?.n||0,botAccounts:bots?.n||0,activeLastFiveMinutes:recent?.n||0,playersInActiveGames:playing?.n||0,activeRooms:rooms?.n||0,openReports:reports?.n||0,openSupportRequests:support?.n||0},server:{status:"online",database:"connected"}});
    }
    if (p === "/api/v1/admin/users" && req.method === "GET") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const search=(new URL(req.url).searchParams.get("q")||"").trim().slice(0,80),limit=Math.min(50,Math.max(1,Number(new URL(req.url).searchParams.get("limit")||25))),offset=Math.min(5000,Math.max(0,Number(new URL(req.url).searchParams.get("offset")||0)));
      const like="%"+search+"%", normalizedPhone=phNormalizeRequestedIranPhone(search), phoneHash=normalizedPhone?await phHmac("phone:"+normalizedPhone,e.PHONE_HASH_SECRET):"";
      const rows=await e.PLAYHUB_DB.prepare("SELECT u.id,u.provider,u.username,p.display_name,u.role,u.moderation_status,u.moderation_reason,u.created_at,u.last_seen_at,COALESCE(pp.xp,0) xp,COALESCE(pp.games_played,0) games_played,COALESCE(pp.wins,0) wins FROM users u LEFT JOIN profiles p ON p.user_id=u.id LEFT JOIN player_progress pp ON pp.user_id=u.id WHERE u.provider='telegram' AND u.phone_hash IS NOT NULL AND u.phone_hash<>'' AND (?='' OR u.id LIKE ? OR COALESCE(u.username,'') LIKE ? OR COALESCE(p.display_name,'') LIKE ? OR u.phone_hash=?) ORDER BY u.created_at DESC LIMIT ? OFFSET ?").bind(search,like,like,like,phoneHash,limit,offset).all();
      const count=await e.PLAYHUB_DB.prepare("SELECT COUNT(*) n FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.provider='telegram' AND (?='' OR u.id LIKE ? OR COALESCE(u.username,'') LIKE ? OR COALESCE(p.display_name,'') LIKE ? OR u.phone_hash=?)").bind(search,like,like,like,phoneHash).first();
      return out({users:rows.results||[],total:count?.n||0,limit,offset});
    }
    if (p === "/api/v1/admin/notifications" && req.method === "POST") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const b=await read(req),title=typeof b?.title==="string"?b.title.trim():"",body=typeof b?.body==="string"?b.body.trim():"",recipient=typeof b?.recipientUserId==="string"&&b.recipientUserId.trim()?b.recipientUserId.trim():null;
      if(!title||title.length>120||!body||body.length>2000)return out({error:"عنوان و متن پیام را بررسی کن."},400);
      if(recipient&&!await e.PLAYHUB_DB.prepare("SELECT id FROM users WHERE id=? AND provider<>'bot'").bind(recipient).first())return out({error:"کاربر پیدا نشد."},404);
      const id=uid();await e.PLAYHUB_DB.prepare("INSERT INTO admin_notifications(id,created_by,recipient_user_id,title,body) VALUES(?,?,?,?,?)").bind(id,a.id,recipient,title,body).run();
      await e.PLAYHUB_DB.prepare("INSERT INTO admin_audit_log(id,actor_user_id,action,target_user_id,details_json) VALUES(?,?,?,?,?)").bind(uid(),a.id,recipient?"direct_message":"global_announcement",recipient,JSON.stringify({notificationId:id,title})).run();
      return out({ok:true,id,scope:recipient?"direct":"global"},201);
    }
    if (p === "/api/v1/admin/reports" && req.method === "GET") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const rows=await e.PLAYHUB_DB.prepare("SELECT r.*,rp.display_name reporter_name,ru.username reporter_username,pp.display_name reported_name,pu.username reported_username FROM player_reports r JOIN users ru ON ru.id=r.reporter_user_id LEFT JOIN profiles rp ON rp.user_id=ru.id LEFT JOIN users pu ON pu.id=r.reported_user_id LEFT JOIN profiles pp ON pp.user_id=pu.id ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END,r.created_at DESC LIMIT 100").all();
      return out({reports:rows.results||[]});
    }
    const reportReview=p.match(/^\/api\/v1\/admin\/reports\/([^/]+)$/);
    if(reportReview&&req.method==="PATCH"){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const b=await read(req),status=b?.status,notes=typeof b?.reviewNotes==="string"?b.reviewNotes.trim():"";
      if(!["reviewing","actioned","dismissed","open"].includes(status)||notes.length>2000)return out({error:"وضعیت یا توضیحات نامعتبر است."},400);
      const id=decodeURIComponent(reportReview[1]);const result=await e.PLAYHUB_DB.prepare("UPDATE player_reports SET status=?,review_notes=?,reviewed_by=?,updated_at=? WHERE id=?").bind(status,notes,a.id,new Date().toISOString(),id).run();
      if(!(result.meta?.changes||0))return out({error:"گزارش پیدا نشد."},404);
      await e.PLAYHUB_DB.prepare("INSERT INTO admin_audit_log(id,actor_user_id,action,details_json) VALUES(?,?,?,?)").bind(uid(),a.id,"review_report",JSON.stringify({reportId:id,status})).run();
      return out({ok:true});
    }
    if (p === "/api/v1/admin/support" && req.method === "GET") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const rows=await e.PLAYHUB_DB.prepare("SELECT s.*,u.username,p.display_name FROM support_requests s JOIN users u ON u.id=s.user_id LEFT JOIN profiles p ON p.user_id=u.id ORDER BY CASE s.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,s.created_at DESC LIMIT 100").all();
      return out({requests:rows.results||[]});
    }
    const supportReview=p.match(/^\/api\/v1\/admin\/support\/([^/]+)$/);
    if(supportReview&&req.method==="PATCH"){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const b=await read(req),status=b?.status,reply=typeof b?.adminReply==="string"?b.adminReply.trim():"";
      if(!["open","in_progress","resolved","closed"].includes(status)||reply.length>3000)return out({error:"وضعیت یا پاسخ نامعتبر است."},400);
      const id=decodeURIComponent(supportReview[1]);const result=await e.PLAYHUB_DB.prepare("UPDATE support_requests SET status=?,admin_reply=?,responded_by=?,updated_at=? WHERE id=?").bind(status,reply,a.id,new Date().toISOString(),id).run();
      if(!(result.meta?.changes||0))return out({error:"درخواست پیدا نشد."},404);
      await e.PLAYHUB_DB.prepare("INSERT INTO admin_audit_log(id,actor_user_id,action,details_json) VALUES(?,?,?,?)").bind(uid(),a.id,"respond_support",JSON.stringify({requestId:id,status})).run();
      return out({ok:true});
    }
    const moderation=p.match(/^\/api\/v1\/admin\/users\/([^/]+)\/moderation$/);
    if(moderation&&req.method==="PATCH"){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const target=decodeURIComponent(moderation[1]),b=await read(req),status=b?.status,reason=typeof b?.reason==="string"?b.reason.trim():"";
      if(target===a.id)return out({error:"مدیر نمی‌تواند حساب خودش را از این بخش محدود کند."},400);
      if(!["active","restricted","banned"].includes(status)||reason.length>500)return out({error:"وضعیت یا دلیل نامعتبر است."},400);
      const result=await e.PLAYHUB_DB.prepare("UPDATE users SET moderation_status=?,moderation_reason=?,moderated_at=?,moderated_by=? WHERE id=? AND role='user'").bind(status,reason||null,new Date().toISOString(),a.id,target).run();
      if(!(result.meta?.changes||0))return out({error:"حساب کاربر پیدا نشد یا امکان تغییر نقش آن وجود ندارد."},404);
      await e.PLAYHUB_DB.prepare("INSERT INTO admin_audit_log(id,actor_user_id,action,target_user_id,details_json) VALUES(?,?,?,?,?)").bind(uid(),a.id,"moderate_user",target,JSON.stringify({status,reason})).run();
      return out({ok:true,status});
    }
    const revokeSessions=p.match(/^\/api\/v1\/admin\/users\/([^/]+)\/sessions$/);
    if(revokeSessions&&req.method==="DELETE"){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.role!=="admin")return out({error:"Forbidden"},403);
      const target=decodeURIComponent(revokeSessions[1]);if(target===a.id)return out({error:"مدیر نمی‌تواند نشست خودش را از این بخش لغو کند."},400);
      const targetUser=await e.PLAYHUB_DB.prepare("SELECT id FROM users WHERE id=? AND role='user' AND provider='telegram'").bind(target).first();
      if(!targetUser)return out({error:"حساب کاربر پیدا نشد."},404);
      const result=await e.PLAYHUB_DB.prepare("DELETE FROM auth_sessions WHERE user_id=?").bind(target).run();
      await e.PLAYHUB_DB.prepare("INSERT INTO admin_audit_log(id,actor_user_id,action,target_user_id,details_json) VALUES(?,?,?,?,?)").bind(uid(),a.id,"revoke_user_sessions",target,JSON.stringify({revokedSessions:result.meta?.changes||0})).run();
      return out({ok:true,revokedSessions:result.meta?.changes||0});
    }
    if (p === "/api/v1/notifications" && req.method === "GET") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);
      const rows=await e.PLAYHUB_DB.prepare("SELECT n.id,n.title,n.body,n.created_at,CASE WHEN r.user_id IS NULL THEN 0 ELSE 1 END is_read FROM admin_notifications n LEFT JOIN user_notification_reads r ON r.notification_id=n.id AND r.user_id=? WHERE n.recipient_user_id IS NULL OR n.recipient_user_id=? ORDER BY n.created_at DESC LIMIT 50").bind(a.id,a.id).all();
      return out({notifications:rows.results||[]});
    }
    if (p === "/api/v1/notifications/read" && req.method === "POST") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const id=String((await read(req))?.notificationId||"");
      if(!id)return out({error:"شناسه اعلان نامعتبر است."},400);
      await e.PLAYHUB_DB.prepare("INSERT OR IGNORE INTO user_notification_reads(notification_id,user_id) SELECT id,? FROM admin_notifications WHERE id=? AND (recipient_user_id IS NULL OR recipient_user_id=?)").bind(a.id,id,a.id).run();
      return out({ok:true});
    }
    if (p === "/api/v1/support" && req.method === "POST") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const b=await read(req),subject=typeof b?.subject==="string"?b.subject.trim():"",body=typeof b?.body==="string"?b.body.trim():"";
      if(!subject||subject.length>120||!body||body.length>3000)return out({error:"عنوان و متن درخواست را بررسی کن."},400);
      const id=uid();await e.PLAYHUB_DB.prepare("INSERT INTO support_requests(id,user_id,subject,body) VALUES(?,?,?,?)").bind(id,a.id,subject,body).run();return out({ok:true,id},201);
    }
    if (p === "/api/v1/support/mine" && req.method === "GET") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const rows=await e.PLAYHUB_DB.prepare("SELECT id,subject,body,status,admin_reply,created_at,updated_at FROM support_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(a.id).all();return out({requests:rows.results||[]});
    }
    if (p === "/api/v1/reports" && req.method === "POST") {
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const b=await read(req),category=typeof b?.category==="string"?b.category.trim():"",details=typeof b?.details==="string"?b.details.trim():"",target=typeof b?.reportedUserId==="string"?b.reportedUserId:null,room=typeof b?.roomId==="string"?b.roomId:null;
      if(!category||category.length>80||details.length<1||details.length>2000)return out({error:"دسته‌بندی و توضیحات گزارش را بررسی کن."},400);
      if(target===a.id)return out({error:"نمی‌توانی حساب خودت را گزارش کنی."},400);
      if(target&&!await e.PLAYHUB_DB.prepare("SELECT id FROM users WHERE id=?").bind(target).first())return out({error:"بازیکن پیدا نشد."},404);
      if(room&&!await e.PLAYHUB_DB.prepare("SELECT id FROM rooms WHERE id=?").bind(room).first())return out({error:"بازی پیدا نشد."},404);
      const id=uid();await e.PLAYHUB_DB.prepare("INSERT INTO player_reports(id,reporter_user_id,reported_user_id,room_id,category,details) VALUES(?,?,?,?,?,?)").bind(id,a.id,target,room,category,details).run();return out({ok:true,id},201);
    }
    if (req.method === "GET" && p === "/api/v1/me") {
      const a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      const profile = await e.PLAYHUB_DB.prepare("SELECT u.id,u.provider,u.username,u.role,u.moderation_status,p.display_name,p.bio FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=?").bind(a.id).first();
      return out({ user: { id: profile.id, provider: profile.provider, username: profile.username || "", displayName: profile.display_name || "کاربر PlayHub", bio: profile.bio || "", role: profile.role || "user", moderationStatus: profile.moderation_status || "active" } });
    }
    if (req.method === "PATCH" && p === "/api/v1/me/profile") {
      const a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      const b = await read(req);
      if (!b || typeof b !== "object") return out({ error: "Invalid JSON" }, 400);
      const username = typeof b.username === "string" ? b.username.trim() : "";
      const bio = typeof b.bio === "string" ? b.bio.trim() : "";
      const displayName = typeof b.displayName === "string" ? b.displayName.trim() : "";
      if (username && !/^[A-Za-z0-9_]{3,20}$/.test(username)) return out({ error: "نام کاربری باید ۳ تا ۲۰ نویسه و فقط شامل حروف انگلیسی، عدد یا _ باشد." }, 400);
      if (bio.length > 160) return out({ error: "بیوگرافی حداکثر ۱۶۰ نویسه است." }, 400);
      if (displayName && (displayName.length < 2 || displayName.length > 24)) return out({ error: "نام نمایشی باید بین ۲ تا ۲۴ نویسه باشد." }, 400);
      try {
        await e.PLAYHUB_DB.batch([
          e.PLAYHUB_DB.prepare("UPDATE users SET username=? WHERE id=?").bind(username || null, a.id),
          e.PLAYHUB_DB.prepare("UPDATE profiles SET display_name=COALESCE(?,display_name),bio=?,updated_at=? WHERE user_id=?").bind(displayName || null, bio, new Date().toISOString(), a.id)
        ]);
      } catch (error) {
        return out({ error: "این نام کاربری قبلاً انتخاب شده است یا ذخیره‌سازی انجام نشد." }, 409);
      }
      const profile = await e.PLAYHUB_DB.prepare("SELECT u.id,u.provider,u.username,u.role,u.moderation_status,p.display_name,p.bio FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=?").bind(a.id).first();
      return out({ user: { id: profile.id, provider: profile.provider, username: profile.username || "", displayName: profile.display_name || "کاربر PlayHub", bio: profile.bio || "", role: profile.role || "user", moderationStatus: profile.moderation_status || "active" } });
    }

    if(req.method==="GET"&&p==="/api/v1/friends"){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);
      const friends=await e.PLAYHUB_DB.prepare("SELECT u.id,u.username,p.display_name,p.bio FROM friendships f JOIN users u ON u.id=CASE WHEN f.user_low_id=? THEN f.user_high_id ELSE f.user_low_id END LEFT JOIN profiles p ON p.user_id=u.id WHERE f.user_low_id=? OR f.user_high_id=? ORDER BY p.display_name COLLATE NOCASE").bind(a.id,a.id,a.id).all();
      const incoming=await e.PLAYHUB_DB.prepare("SELECT r.id,u.id AS user_id,u.username,p.display_name,p.bio,r.created_at FROM friend_requests r JOIN users u ON u.id=r.requester_user_id LEFT JOIN profiles p ON p.user_id=u.id WHERE r.recipient_user_id=? AND r.status='pending' ORDER BY r.created_at DESC LIMIT 100").bind(a.id).all();
      const outgoing=await e.PLAYHUB_DB.prepare("SELECT r.id,u.id AS user_id,u.username,p.display_name,r.created_at FROM friend_requests r JOIN users u ON u.id=r.recipient_user_id LEFT JOIN profiles p ON p.user_id=u.id WHERE r.requester_user_id=? AND r.status='pending' ORDER BY r.created_at DESC LIMIT 100").bind(a.id).all();
      return out({friends:friends.results||[],incoming:incoming.results||[],outgoing:outgoing.results||[]});
    }
    if(req.method==="POST"&&p==="/api/v1/friends/requests"){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const b=await read(req),username=typeof b?.username==="string"?b.username.trim().replace(/^@/,""):"";
      if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return out({error:"نام کاربری معتبر نیست."},400);
      const target=await e.PLAYHUB_DB.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
      if(!target)return out({error:"کاربری با این نام پیدا نشد."},404);if(target.id===a.id)return out({error:"نمی‌توانی خودت را اضافه کنی."},400);
      const pair=[a.id,target.id].sort();const existing=await e.PLAYHUB_DB.prepare("SELECT 1 AS ok FROM friendships WHERE user_low_id=? AND user_high_id=?").bind(pair[0],pair[1]).first();
      if(existing)return out({error:"این کاربر از قبل در فهرست دوستانت است."},409);
      const pending=await e.PLAYHUB_DB.prepare("SELECT id FROM friend_requests WHERE ((requester_user_id=? AND recipient_user_id=?) OR (requester_user_id=? AND recipient_user_id=?)) AND status='pending'").bind(a.id,target.id,target.id,a.id).first();
      if(pending)return out({error:"درخواست دوستی از قبل وجود دارد."},409);
      const id=uid();try{await e.PLAYHUB_DB.prepare("INSERT INTO friend_requests(id,requester_user_id,recipient_user_id,status) VALUES(?,?,?,'pending')").bind(id,a.id,target.id).run()}catch(_){return out({error:"درخواست تکراری است."},409)}
      return out({ok:true,requestId:id},201);
    }
    if(req.method==="PATCH"&&p.startsWith("/api/v1/friends/requests/")){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const id=decodeURIComponent(p.slice("/api/v1/friends/requests/".length)),b=await read(req),action=b?.action;
      if(!["accept","reject"].includes(action))return out({error:"عملیات نامعتبر است."},400);
      const r=await e.PLAYHUB_DB.prepare("SELECT requester_user_id FROM friend_requests WHERE id=? AND recipient_user_id=? AND status='pending'").bind(id,a.id).first();
      if(!r)return out({error:"درخواست پیدا نشد."},404);
      if(action==="reject")await e.PLAYHUB_DB.prepare("UPDATE friend_requests SET status='rejected',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(id).run();
      else{const pair=[a.id,r.requester_user_id].sort();await e.PLAYHUB_DB.batch([e.PLAYHUB_DB.prepare("UPDATE friend_requests SET status='accepted',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='pending'").bind(id),e.PLAYHUB_DB.prepare("INSERT OR IGNORE INTO friendships(user_low_id,user_high_id) VALUES(?,?)").bind(pair[0],pair[1])])}
      return out({ok:true,action});
    }
    if(req.method==="DELETE"&&p.startsWith("/api/v1/friends/")){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);const pair=[a.id,decodeURIComponent(p.slice("/api/v1/friends/".length))].sort();
      await e.PLAYHUB_DB.prepare("DELETE FROM friendships WHERE user_low_id=? AND user_high_id=?").bind(pair[0],pair[1]).run();return out({ok:true});
    }
    if(req.method==="GET"&&p.startsWith("/api/v1/profiles/")){
      const username=decodeURIComponent(p.slice("/api/v1/profiles/".length)).replace(/^@/,"");
      if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return out({error:"نام کاربری معتبر نیست."},400);
      const q=await e.PLAYHUB_DB.prepare("SELECT u.id,u.username,p.display_name,p.bio FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.username=? COLLATE NOCASE").bind(username).first();
      if(!q)return out({error:"پروفایل پیدا نشد."},404);return out({profile:{id:q.id,username:q.username,displayName:q.display_name||"بازیکن PlayHub",bio:q.bio||""}});
    }
    if(p.startsWith("/api/v1/messages/")){
      const a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(a.moderation_status==="restricted"&&req.method==="POST")return out({error:"ارسال پیام برای این حساب موقتاً محدود شده است."},403);const friendId=decodeURIComponent(p.slice("/api/v1/messages/".length)),pair=[a.id,friendId].sort();
      const ok=await e.PLAYHUB_DB.prepare("SELECT 1 AS ok FROM friendships WHERE user_low_id=? AND user_high_id=?").bind(pair[0],pair[1]).first();
      if(!ok)return out({error:"برای پیام دادن ابتدا باید دوست باشید."},403);
      if(req.method==="GET"){const m=await e.PLAYHUB_DB.prepare("SELECT id,sender_user_id,recipient_user_id,body,created_at FROM direct_messages WHERE (sender_user_id=? AND recipient_user_id=?) OR (sender_user_id=? AND recipient_user_id=?) ORDER BY created_at DESC LIMIT 50").bind(a.id,friendId,friendId,a.id).all();return out({messages:(m.results||[]).reverse()})}
      if(req.method==="POST"){const b=await read(req),body=typeof b?.body==="string"?b.body.trim():"";if(!body||body.length>1000)return out({error:"پیام باید بین ۱ تا ۱۰۰۰ نویسه باشد."},400);const id=uid();await e.PLAYHUB_DB.prepare("INSERT INTO direct_messages(id,sender_user_id,recipient_user_id,body) VALUES(?,?,?,?)").bind(id,a.id,friendId,body).run();const message=await e.PLAYHUB_DB.prepare("SELECT id,sender_user_id,recipient_user_id,body,created_at FROM direct_messages WHERE id=?").bind(id).first();return out({message},201)}
    }

    if (req.method === "POST" && p === "/api/v1/rooms") {
      let a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      if (a.moderation_status === "restricted") return out({ error: "امکان ساخت اتاق برای این حساب موقتاً محدود شده است." }, 403);
      let b = await read(req), g = b?.gameType, m = g === "chess" ? 2 : Number(b?.maxPlayers || 4);
      if (!["uno", "chess"].includes(g) || !Number.isInteger(m) || m < 2 || m > (g === "chess" ? 2 : 4)) return out({ error: "Invalid game or player limit" }, 400);
      let id = uid(), t = now();
      await e.PLAYHUB_DB.prepare("INSERT INTO rooms(id,game_type,status,visibility,host_user_id,max_players,created_at,updated_at) VALUES(?,?,'waiting',?,?,?,?,?)").bind(id, g, b.visibility === "public" ? "public" : "private", a.id, m, t, t).run();
      await e.PLAYHUB_DB.prepare("INSERT INTO room_players(room_id,user_id,seat,joined_at) VALUES(?,?,0,?)").bind(id, a.id, t).run();
      return out({ room: { id, gameType: g, maxPlayers: m, status: "waiting" } }, 201);
    }
const botRoom = p.match(/^\/api\/v1\/rooms\/([a-f0-9-]+)\/bot$/);
    if (req.method === "POST" && botRoom) {
      const a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      const room = await e.PLAYHUB_DB.prepare("SELECT id,game_type,status,host_user_id,max_players FROM rooms WHERE id=?").bind(botRoom[1]).first();
      if (!room || room.status !== "waiting") return out({ error: "Room not found or already started" }, 404);
      if (room.host_user_id !== a.id) return out({ error: "Only the room host can add bots" }, 403);
      const countRow = await e.PLAYHUB_DB.prepare("SELECT COUNT(*) AS n FROM room_players WHERE room_id=?").bind(room.id).first();
      const requested = Number((await read(req))?.count || 1);
      const available = room.max_players - (countRow?.n || 0);
      if (!Number.isInteger(requested) || requested < 1 || requested > 3) return out({ error: "Invalid bot count" }, 400);
      const botCount = Math.min(requested, available, room.game_type === "chess" ? 1 : 3);
      if (botCount < 1) return out({ error: "Room is full" }, 409);
      const bots = [];
      for (let i = 0; i < botCount; i += 1) {
        const id = uid();
        const accessToken = hex(crypto.getRandomValues(new Uint8Array(32)));
        const stamp = new Date().toISOString();
        const displayName = room.game_type === "uno" ? "ربات اونو " + (i + 1) : "ربات شطرنج";
        await e.PLAYHUB_DB.batch([
          e.PLAYHUB_DB.prepare("INSERT INTO users(id,provider,provider_user_id,created_at,last_seen_at) VALUES(?,'bot',?,?,?)").bind(id, id, now(), now()),
          e.PLAYHUB_DB.prepare("INSERT INTO profiles(user_id,display_name,bio,locale,created_at,updated_at) VALUES(?,?,?,'fa',?,?)").bind(id, displayName, "حریف هوشمند PlayHub", stamp, stamp),
          e.PLAYHUB_DB.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await sha(accessToken), id, now() + 2592000, now()),
          e.PLAYHUB_DB.prepare("INSERT INTO room_players(room_id,user_id,seat,joined_at) VALUES(?,?,?,?)").bind(room.id, id, (countRow?.n || 0) + i, stamp)
        ]);
        bots.push({ id, displayName, accessToken, expiresIn: 2592000 });
      }
      return out({ bots }, 201);
    }
    let j = p.match(/^\/api\/v1\/rooms\/([a-f0-9-]+)\/join$/);
    if (req.method === "POST" && j) {
      let a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      if (a.moderation_status === "restricted") return out({ error: "امکان ورود به بازی برای این حساب موقتاً محدود شده است." }, 403);
      let r = await e.PLAYHUB_DB.prepare("SELECT * FROM rooms WHERE id=? AND status='waiting'").bind(j[1]).first();
      if (!r) return out({ error: "Room not found" }, 404);
      let ex = await e.PLAYHUB_DB.prepare("SELECT seat FROM room_players WHERE room_id=? AND user_id=?").bind(r.id, a.id).first();
      if (!ex) {
        let n = await e.PLAYHUB_DB.prepare("SELECT COUNT(*) n FROM room_players WHERE room_id=?").bind(r.id).first();
        if (n.n >= r.max_players) return out({ error: "Room full" }, 409);
        await e.PLAYHUB_DB.prepare("INSERT INTO room_players(room_id,user_id,seat,joined_at) VALUES(?,?,?,?)").bind(r.id, a.id, n.n, now()).run();
      }
      return out({ room: { id: r.id, gameType: r.game_type, status: r.status } });
    }
    if (req.method === "GET" && p === "/api/v1/rooms") {
      let a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      let r = await e.PLAYHUB_DB.prepare("SELECT r.id,r.game_type,r.max_players,COUNT(p.user_id) player_count FROM rooms r LEFT JOIN room_players p ON p.room_id=r.id WHERE r.status='waiting' AND (r.visibility='public' OR r.host_user_id=?) GROUP BY r.id ORDER BY r.created_at DESC LIMIT 50").bind(a.id).all();
      return out({ rooms: r.results || [] });
    }
    let tkt = p.match(/^\/api\/v1\/rooms\/([a-f0-9-]+)\/ticket$/);
    if (req.method === "POST" && tkt) {
      let a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      let m = await e.PLAYHUB_DB.prepare("SELECT 1 ok FROM room_players WHERE room_id=? AND user_id=?").bind(tkt[1], a.id).first();
      if (!m) return out({ error: "Forbidden" }, 403);
      let ticket = hex(crypto.getRandomValues(new Uint8Array(24))), n = now();
      await e.PLAYHUB_DB.prepare("INSERT INTO ws_tickets(ticket_hash,room_id,user_id,expires_at,created_at) VALUES(?,?,?,?,?)").bind(await sha(ticket), tkt[1], a.id, n + 60, n).run();
      return out({ websocketUrl: "wss://" + u.host + "/ws/rooms/" + tkt[1] + "?ticket=" + ticket, expiresIn: 60 });
    }
    if (req.method === "POST" && p === "/api/v1/telegram/setup") {
      let a = await user(req, e);
      if (!a) return out({ error: "Unauthorized" }, 401);
      if (!e.TELEGRAM_BOT_TOKEN || !e.TELEGRAM_WEBHOOK_SECRET) return out({ error: "Telegram secrets are not configured" }, 503);
      if (e.TELEGRAM_WEBHOOK_SECRET.length < 32) return out({ error: "Webhook secret must contain at least 32 characters" }, 503);
      let me = await tg(e, "getMe", {});
      let hook = await tg(e, "setWebhook", { url: "https://playhub-api.seiedh51214.workers.dev/telegram/webhook", secret_token: e.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message"], drop_pending_updates: false });
      return out({ ok: true, bot: { username: me.username, firstName: me.first_name }, webhook: hook });
    }
    if (req.method === "POST" && p === "/telegram/webhook") {
      if (!e.TELEGRAM_BOT_TOKEN || !e.TELEGRAM_WEBHOOK_SECRET || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== e.TELEGRAM_WEBHOOK_SECRET) return out({ error: "Unauthorized" }, 401);
      const update = await read(req);
      if (update) await phHandleTelegramUpdate(update, e);
      return out({ ok: true });
    }
    if (p.startsWith("/ws/rooms/") && req.headers.get("Upgrade") === "websocket") return e.ROOMS.get(e.ROOMS.idFromName(p.slice(10))).fetch(req);
    return out({ error: "Not Found" }, 404);
  } catch (err) {
    console.error(err);
    return out({ error: "Internal server error" }, 500);
  }
} };
var RoomDurableObject = class {
  constructor(state, env) {
    this.s = state;
    this.e = env;
    this.queue = Promise.resolve();
  }
  enqueue(fn) {
    const task = this.queue.then(fn, fn);
    this.queue = task.catch(() => {
    });
    return task;
  }
  async fetch(req) {
    const u = new URL(req.url), roomId = u.pathname.match(/^\/ws\/rooms\/([a-f0-9-]+)$/)?.[1], ticket = u.searchParams.get("ticket");
    if (!roomId || !ticket || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
    const hash = await sha(ticket);
    const grant = await this.e.PLAYHUB_DB.prepare("DELETE FROM ws_tickets WHERE ticket_hash=? AND expires_at>? RETURNING room_id,user_id").bind(hash, now()).first();
    if (!grant || grant.room_id !== roomId) return new Response("Ticket invalid", { status: 401 });
    const member = await this.e.PLAYHUB_DB.prepare("SELECT 1 ok FROM room_players WHERE room_id=? AND user_id=?").bind(roomId, grant.user_id).first();
    if (!member) return new Response("Forbidden", { status: 403 });
    const room = await this.e.PLAYHUB_DB.prepare("SELECT game_type,status FROM rooms WHERE id=?").bind(roomId).first();
    if (!room) return new Response("Room not found", { status: 404 });
    const players = await this.e.PLAYHUB_DB.prepare("SELECT user_id FROM room_players WHERE room_id=? ORDER BY seat").bind(roomId).all();
    const playerIds = (players.results || []).map((x) => x.user_id);
    if (!playerIds.includes(grant.user_id)) return new Response("Forbidden", { status: 403 });
    await this.enqueue(async () => {
      let game2 = await this.s.storage.get("game");
      if (!game2 && playerIds.length >= 2) {
        game2 = room.game_type === "uno" ? { kind: "uno", state: createUnoGameV2(playerIds), players: playerIds, seq: 0, seen: [] } : { kind: "chess", state: serializeChessGame(createChessGame()), players: playerIds, seq: 0, seen: [], finished: false, winner: null };
        await this.s.storage.put("game", game2);
        await this.e.PLAYHUB_DB.prepare("UPDATE rooms SET status='active',updated_at=? WHERE id=? AND status='waiting'").bind(now(), roomId).run();
      }
    });
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    this.s.acceptWebSocket(server);
    server.serializeAttachment({ roomId, userId: grant.user_id, gameType: room.game_type });
    server.send(JSON.stringify({ type: "connected", roomId, gameType: room.game_type }));
    const chatHistory = (await this.s.storage.get("room_chat")) || [];
    for (const message of chatHistory.slice(-100)) server.send(JSON.stringify(message));
    const game = await this.s.storage.get("game");
    if (game?.kind === "uno" || game?.kind === "chess") this.broadcastState(game);
    else server.send(JSON.stringify({ type: "waiting", gameType: room.game_type, players: playerIds.length, required: 2, reason: room.game_type === "chess" ? "chess_engine_not_deployed" : "waiting_for_players" }));
    this.broadcast({ type: "presence", online: this.s.getWebSockets().length });
    return new Response(null, { status: 101, webSocket: client });
  }
  sendState(ws, game, userId) {
    if (game.kind === "uno") {
      const g = game.state, hand = g.hands[userId] || [];
      const opponents = g.players.filter((id) => id !== userId).map((id) => ({ id, count: g.hands[id]?.length || 0 }));
      ws.send(JSON.stringify({ type: "game_state", gameType: "uno", seq: game.seq, players: g.players, currentPlayer: g.players[g.current], direction: g.direction, color: g.color, topCard: g.discard.at(-1), hand, opponents, pending: g.pending, unoPending: g.unoPending, winner: g.winner, finished: Boolean(game.finished), drawn: g.drawn, legalMoves: unoLegalMovesV2(g, userId) }));
      return;
    }
    if (game.kind === "chess") {
      const session = restoreChessGame(game.state), turn = session.game.turn();
      const currentPlayer = game.players[turn === "w" ? 0 : 1];
      ws.send(JSON.stringify({ type: "game_state", gameType: "chess", seq: game.seq, players: game.players, currentPlayer, fen: session.game.fen(), turn, legalMoves: session.game.moves({ verbose: true }), snapshot: session.snapshot(), winner: game.winner || null, finished: Boolean(game.finished) }));
    }
  }
  broadcastState(game) {
    for (const ws of this.s.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a?.userId) try {
        this.sendState(ws, game, a.userId);
      } catch {
      }
    }
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > 4096) {
      ws.close(1009, "Too large");
      return;
    }
    let d;
    try {
      d = JSON.parse(msg);
    } catch {
      ws.send(JSON.stringify({ type: "error", error: "invalid_json" }));
      return;
    }
    if (d.type === "ping") {
      ws.send(JSON.stringify({ type: "pong", at: Date.now() }));
      return;
    }
    if (d.type === "sync") {
      const attachment = ws.deserializeAttachment();
      if (!attachment?.userId) {
        ws.send(JSON.stringify({ type: "error", error: "unauthorized" }));
        return;
      }
      const game = await this.s.storage.get("game");
      if (game?.kind === "uno" || game?.kind === "chess") {
        this.sendState(ws, game, attachment.userId);
      } else {
        const room = await this.e.PLAYHUB_DB.prepare("SELECT game_type FROM rooms WHERE id=?").bind(attachment.roomId).first();
        const count = await this.e.PLAYHUB_DB.prepare("SELECT COUNT(*) AS n FROM room_players WHERE room_id=?").bind(attachment.roomId).first();
        ws.send(JSON.stringify({
          type: "waiting",
          gameType: room?.game_type || attachment.gameType,
          players: count?.n || 0,
          required: 2,
          reason: "waiting_for_players"
        }));
      }
      return;
    }
    if (d.type === "chat" || d.type === "reaction") {
      const attachment = ws.deserializeAttachment();
      if (!attachment?.userId) { ws.send(JSON.stringify({ type: "error", error: "unauthorized" })); return; }
      const profile = await this.e.PLAYHUB_DB.prepare("SELECT display_name FROM profiles WHERE user_id=? LIMIT 1").bind(attachment.userId).first();
      const displayName = profile?.display_name || "بازیکن PlayHub";
      if (d.type === "chat") {
        const messageText = typeof d.text === "string" ? d.text.trim() : "";
        if (!messageText || messageText.length > 500) { ws.send(JSON.stringify({ type: "error", error: "invalid_chat_message" })); return; }
        const message = { type: "chat_message", id: crypto.randomUUID(), userId: attachment.userId, displayName, text: messageText, createdAt: new Date().toISOString() };
        const history = (await this.s.storage.get("room_chat")) || []; history.push(message);
        if (history.length > 100) history.splice(0, history.length - 100);
        await this.s.storage.put("room_chat", history); this.broadcast(message); return;
      }
      const allowed = ["👍", "❤️", "😂", "😮", "👏"];
      if (!allowed.includes(d.emoji)) { ws.send(JSON.stringify({ type: "error", error: "invalid_reaction" })); return; }
      this.broadcast({ type: "reaction", userId: attachment.userId, displayName, emoji: d.emoji, createdAt: new Date().toISOString() }); return;
    }
    if (d.type !== "action" || typeof d.actionId !== "string" || !d.actionId || d.actionId.length > 100 || !d.action || typeof d.action.type !== "string") {
      ws.send(JSON.stringify({ type: "error", error: "invalid_action_envelope" }));
      return;
    }
    await this.enqueue(async () => {
      const a = ws.deserializeAttachment(), game = await this.s.storage.get("game");
      if (!a?.userId || !game) {
        ws.send(JSON.stringify({ type: "error", error: "game_not_ready" }));
        return;
      }
      const key = a.userId + ":" + d.actionId;
      if (game.seen.includes(key)) {
        ws.send(JSON.stringify({ type: "action_ack", actionId: d.actionId, duplicate: true, seq: game.seq }));
        this.sendState(ws, game, a.userId);
        return;
      }
      let result;
      if (game.kind === "uno") {
        try {
          result = unoActionV2(game.state, a.userId, d.action);
        } catch (error) {
          console.error("UNO action rejected", error);
          ws.send(JSON.stringify({ type: "error", error: "invalid_action", actionId: d.actionId }));
          return;
        }
        if (!result.ok) {
          ws.send(JSON.stringify({ type: "error", error: result.error || "illegal_action", actionId: d.actionId }));
          return;
        }
        game.seq++;
        if (game.state.winner) game.finished = true;
        game.winner = game.state.winner || null;
      } else if (game.kind === "chess") {
        if (game.finished) {
          ws.send(JSON.stringify({ type: "error", error: "game_over", actionId: d.actionId }));
          return;
        }
        const session = restoreChessGame(game.state);
        const expected = session.game.turn() === "w" ? game.players[0] : game.players[1];
        if (expected !== a.userId) {
          ws.send(JSON.stringify({ type: "error", error: "out_of_turn", actionId: d.actionId }));
          return;
        }
        if (d.action.type !== "move" || !d.action.move || typeof d.action.move.from !== "string" || typeof d.action.move.to !== "string") {
          ws.send(JSON.stringify({ type: "error", error: "invalid_move", actionId: d.actionId }));
          return;
        }
        result = applyChessMove(session, d.action.move);
        if (!result.ok) {
          ws.send(JSON.stringify({ type: "error", error: result.error || "illegal_move", actionId: d.actionId }));
          return;
        }
        game.state = serializeChessGame(session);
        game.seq++;
        game.finished = session.game.isGameOver();
        game.winner = session.game.isCheckmate() ? game.players[session.game.turn() === "w" ? 1 : 0] : null;
      } else {
        ws.send(JSON.stringify({ type: "error", error: "unsupported_game", actionId: d.actionId }));
        return;
      }
      game.seen.push(key);
      if (game.seen.length > 256) game.seen = game.seen.slice(-256);
      await this.s.storage.put("game", game);
      await this.e.PLAYHUB_DB.prepare("INSERT INTO game_events(room_id,actor_user_id,event_type,payload_json) VALUES(?,?,?,?)").bind(a.roomId, a.userId, game.kind + "_action", JSON.stringify({ actionId: d.actionId, action: d.action, seq: game.seq })).run();
      ws.send(JSON.stringify({ type: "action_ack", actionId: d.actionId, seq: game.seq, result }));
      if (game.finished) {
        await this.e.PLAYHUB_DB.prepare("UPDATE rooms SET status='finished',updated_at=? WHERE id=?").bind(now(), a.roomId).run();
        await this.e.PLAYHUB_DB.prepare("INSERT OR IGNORE INTO game_results(id,room_id,winner_user_id,result_json) VALUES(?,?,?,?)").bind(uid(), a.roomId, game.winner, JSON.stringify({ gameType: game.kind, seq: game.seq })).run();
      }
      this.broadcastState(game);
    });
  }
  async webSocketClose() {
    this.broadcast({ type: "presence", online: this.s.getWebSockets().length });
  }
  broadcast(d) {
    for (const w of this.s.getWebSockets()) try {
      w.send(JSON.stringify(d));
    } catch {
    }
  }
};
export {
  RoomDurableObject,
  worker_default as default
};
/*! Bundled license information:

chess.js/dist/esm/chess.js:
  (**
   * @license
   * Copyright (c) 2025, Jeff Hlywa (jhlywa@gmail.com)
   * All rights reserved.
   *
   * Redistribution and use in source and binary forms, with or without
   * modification, are permitted provided that the following conditions are met:
   *
   * 1. Redistributions of source code must retain the above copyright notice,
   *    this list of conditions and the following disclaimer.
   * 2. Redistributions in binary form must reproduce the above copyright notice,
   *    this list of conditions and the following disclaimer in the documentation
   *    and/or other materials provided with the distribution.
   *
   * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
   * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
   * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
   * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
   * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
   * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
   * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
   * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
   * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
   * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
   * POSSIBILITY OF SUCH DAMAGE.
   *)
*/