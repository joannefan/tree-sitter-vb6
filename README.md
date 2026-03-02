# tree-sitter-vb6

## Development process

Reference: https://tree-sitter.github.io/tree-sitter/creating-parsers/1-getting-started.html

Make sure you have the tree-sitter CLI.

`tree-sitter generate`
- Reads the grammar.js file in your current working directory and creates a file called src/parser.c, which implements the parser. 

`tree-sitter build`
- The build command compiles your parser into a dynamically-loadable library, as a shared object (.so, .dylib, or .dll) 

## To use in python projects:
```pip install .```

## To use in node projects: 

From this tree-sitter-vb6 directory:
```npm install```

- (This runs `node-gyp-build` according to package.json - see "scripts")

Check if the build/ folder already exists from a previous run: `ls build`
- if this exists: run `rm -rf build`
- Then run `npm install`
- This should output:

```sh
> tree-sitter-vb6@0.1.0 install
> node-gyp-build

gyp info it worked if it ends with ok
# ... bunch of output
gyp info ok 
```

Now when you run `ls build/Release` you should see `tree_sitter_vb6_binding.node`.

If you don't do the above steps, you won't be able to use updated changes to the parser in your node project!

From tree-sitter-vb6 directory (only need to do this once): 

`npm link`

`cd ../vb6_lsp`

`npm link tree-sitter-vb6`

## TODOs
test/ folder will be updated with tests.

## Caveats / Issues
- newline is required at the end of the last statement to work
- member_access is not left-associative
- Metadata section at top of frm files are poorly parsed
- aliases work when using queries but don't work when traversing nodes manually. So nodes like _const_declaration_s need to be better named
- see other TODOs in the grammar.js 
- array_elem alias might be distracting. It's an alias and only certain when the x() is the LHS of an assignment. All other array element accesses fall under function_invocation and are context dependent.
- minor: may want to reorder rules - currently there is no consistency
- rarer but legal names in vb are not tested
- inline statements are not tested much
- escaped identifier not tested
- REM comments?
- Haven't considered report and control files yet. Only considered frm, cls, bas files
- only tested under Option Explicit assumption

## Credits

Some code scaffolded from:
https://github.com/CodeAnt-AI/tree-sitter-vb-dotnet
