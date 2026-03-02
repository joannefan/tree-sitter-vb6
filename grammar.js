/**
 * @file Vb6 grammar for tree-sitter
 * @author joanne
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

module.exports = grammar({
  name: "vb6",
    // these are ignored during parsing
    extras: $ => [
      $.comment,
      /[ \t\f\u00A0]+/,
      $._line_continuation
    ],
    conflicts: $ => [
      [$.label_statement, $._terminator],
      [$.component_defn_block],
      [$._member_access2],
      [$._member_access2, $._member_access3],
      [$._dot_function_invocation, $._member_access3],
      [$._function_invocation_dot, $._member_access1],
      [$._dot_function_invocation, $._member_access2],
      [$.coordinate_pair, $._parenthesized_expression],
      // [$.coordinate_pair, $._parenthesized_arguments]
    ],

    word: $ => $.identifier,

    rules: {
      source_file: $ => repeat(
        choice(
          $.metadata,
          $._empty_statement,
          $._declaration, 
          $.preprocessor_directive
        )
      ),

      metadata: $ => choice(
        $.version_statement, 
        $.component_defn_block, 
        $.attribute_line,
        $.option_line,
        $.object_line
      ),
      object_line: $ => seq(
        kw("Object"),
        "=",
        /[^\r\n]+/   // match anything up to newline
      ),
      component_defn_block: $ => seq(
        kw('Begin'),
        optional(field('guid', choice($.guid, $.member_access, $.identifier))),
        optional(field('name', $.identifier)),
        repeat1($._terminator),
        repeat(seq(
          choice(
            $.component_property_line, 
            $.component_property_block,
            $.component_defn_block
          ), 
          repeat($._terminator)
        )), 
        kw('End'),
        $._terminator
      ),
      version_statement: $ => seq(
        kw('VERSION'),
        $._literal,
        optional(kw('CLASS')),
        $._terminator
      ),
      guid: $ => token(/\{[0-9A-Fa-f-]{36}\}/),
      component_property_line: $ => seq(
        field('name', $._assignable_var),
        '=',
        field('value', token(/\S.*/)), // match at least 1 non-whitespace character, then anything
        $._terminator
      ),
      component_property_block: $ => seq(
        kw('BeginProperty'),
        field('name', $.identifier),
        optional(seq('(', field('index', $.integer), ')')),
        optional($.guid),
        repeat1($._terminator),
        repeat(seq(
          choice(
            $.component_property_line, 
            $.component_property_block
          ),
          repeat($._terminator)
        )),
        kw('EndProperty'),
        $._terminator
      ),
      option_line: $ => seq(
        kw('Option'),
        choice(
          kw('Explicit'),
          kw('Private'),
          seq(kw('Base'), choice('0', '1')),
          seq(kw('Compare'), choice(kw('Binary'), kw('Text'), kw('Database')))
        ),
        $._terminator
      ),
      
      attribute_line: $ => seq(
        kw('Attribute'),
        choice($.identifier, $.member_access),
        '=',
        choice($._literal, commaSep1($._literal), $.unary_expression),
        $._terminator
      ),
      default_type_declaration: $ => seq(
        choice(
          kw('DefInt'),
          kw('DefLng'),
          kw('DefCur'),
          kw('DefSng'),
          kw('DefDbl'),
          kw('DefStr'),
          kw('DefObj'),
          kw('DefVar'),
          kw('DefBool'),
          kw('DefDate'),
          kw('DefByte')
        ),
        choice(
          commaSep1($.letter_range),
        )
      ),
      letter_range: $ => token(/[A-Za-z](?:-[A-Za-z])?/),
      enum_declaration: $ => seq(
        field('modifiers', optional($.modifiers)),
        kw('Enum'),
        field('name', $.identifier),
        repeat1($._terminator),
        repeat(seq(field('option', $.enum_option), repeat($._terminator))),
        kw('End'), 
        kw('Enum'), 
        $._terminator
      ),
      enum_option: $ => seq(
        field('name', $.identifier),
        optional(seq('=', field('value', $._expression))),
        $._terminator
      ),
      type_declaration: $ => seq(
        field('modifiers', optional($.modifiers)),
        kw('Type'),
        field('name', $.identifier),
        repeat1($._terminator),
        repeat(seq(field('field', $.var_declarator), repeat1($._terminator))),
        kw('End'),
        kw('Type'),
        $._terminator
      ),
      modifiers: $ => repeat1($.modifier),
      modifier: $ => choice(
        kw('Public'),
        kw('Private'),
        kw('Static'),
        kw('Default'),
        kw('WithEvents'),
        kw('Friend'),
        kw('Global')
      ),
      _declaration: $ => choice(
        $.enum_declaration,
        $.type_declaration,
        $.const_declaration,
        $.var_declaration, 
        $.sub_declaration,
        $.function_declaration,
        $.property_declaration,
        $.event_declaration, // Event Something()
        $.external_declaration, // Declare Function/Sub
        $.implements_declaration,
        $.default_type_declaration
      ),

      // [Public|Private] Const constantname [As type] = expression
      // The expression on the right side of the equal sign ( = ) can also be 
      // an expression that results in a number or string (although that expression 
      // can't contain calls to functions).
      const_declaration: $ => seq(
        $._const_declaration_s,
        $._terminator
      ),
      _const_declaration_s: $ => seq(
        field('modifiers', optional($.modifiers)), 
        kw('Const'),
        field('declarator', commaSep1($.var_declarator))
      ),
      _var_declaration_s: $ => seq(
        choice(
          field('modifiers', $.modifiers),
          kw('Dim')
        ),
        field('declarator', commaSep1($.var_declarator))
      ),
      var_declaration: $ => seq(
        $._var_declaration_s,
        $._terminator
      ),
      var_declarator: $ => seq(
        field('name', $.identifier),
        field('rank', optional($.array_rank)),
        field('type', optional($.as_type)),
        optional(seq('=', field('value', $._expression)))
      ),
      // covers () / (10) / (1 To 10)
      array_rank: $ => choice(
        $.dynamic_arr,
        seq(
          '(', 
          commaSep1(choice(
              alias($._expression, $.upper_bound), // eg, (10)
              $.range_clause
            )
          ),
          ')'
        )
      ),
      range_clause: $ => seq(
        field('lower_bound', $._expression), 
        kw('To'), 
        field('upper_bound', $._expression) 
      ),
      as_type: $ => seq(
        kw('As'),
        field('ty', $._type)
      ),
      _type: $ => prec.right(choice(
        seq($.primitive_type, optional($.fixed_length_string)),
        $.nonprimitive_type,
        $.instantiation // this isn't really a type though
      )),
      fixed_length_string: $ => seq('*', choice($.integer, $.identifier)), // not sure if only int literal is allowed
      nonprimitive_type: $ => choice(
        alias($.dotted_identifier, $.member_access),
        $.identifier
      ),
      dotted_identifier: $ => seq(
        repeat1(alias($.identifier_dot, $.identifier)),
        $.identifier
      ),
      primitive_type: $ => choice(
        kw('Boolean'),
        kw('Byte'),
        kw('Integer'),
        kw('Long'),
        kw('Single'),
        kw('Double'),
        kw('String'), 
        kw('Date'),
        kw('Currency'),
        kw('Object'), // technically Variant in vb6?
        kw('Variant'),
        kw('Any')
      ),
      // [Private | Public | Friend] [Static] Subname [(arglist)]
      // [statements]
      // [Exit Sub]
      // two types of Sub procedures, general procedures and event procedures.
      // event prcoedures:
      // Private Sub Form_eventname (arguments)      OR      Private Sub controlname_eventname (arguments )
      // An event procedure for a control combines the control's actual name (specified in the Name property), an underscore (_), and the event name.
      // When a procedure name does not match a control name, it becomes a general procedure.
      sub_declaration: $ => seq(
        // optional($.attribute_block),
        field('modifiers', optional($.modifiers)),
        kw('Sub'),
        field('name', $.identifier),
        field('parameters', $.parameters),
        $._terminator,
        repeat($._statement),
        kw('End'),
        kw('Sub'),
        $._terminator
      ),
      // [Private|Public][Static] Function procedurename (arguments) [Astype] statements
      // End Function
      // Function procedures have data types, just as variables do. This determines the type of the return value. 
      // In the absence of an As clause, the type is the default Variant type.
      // You return a value by assigning it to the procedurename itself.
      function_declaration: $ => seq(
        // optional($.attribute_block),
        field('modifiers', optional($.modifiers)),
        kw('Function'),
        field('name', $.identifier),
        field('parameters', $.parameters),
        optional(field('return_type', $._as_return_type)), 
        $._terminator,
        repeat($._statement),
        kw('End'),
        kw('Function'),
        $._terminator
      ),
      _as_return_type: $ => seq(
        kw('As'),
        $.return_type
      ),
      return_type: $ => seq(
        choice($.primitive_type, $.nonprimitive_type),
        optional($.dynamic_arr)
      ),
      dynamic_arr: $ => seq('(', ')'),
      property_kind: $ => choice(kw('Get'), kw('Let'), kw('Set')),
      property_declaration: $ => seq(
        // optional($.attribute_block),
        field('modifiers', optional($.modifiers)),
        kw('Property'),
        field('kind', $.property_kind),
        field('name', $.identifier),
        optional(field('parameters', $.parameters)),
        optional(field('return_type', $._as_return_type)),
        $._terminator,
        repeat($._statement),
        kw('End'),
        kw('Property'),
        $._terminator
      ),
      // eg, Private Event Updated(ByVal value As Integer)
      event_declaration: $ => seq(
        // optional($.attribute_block),
        field('modifiers', optional($.modifiers)),
        kw('Event'),
        field('name', $.identifier),
        field('parameters', $.parameters),
        $._terminator
      ),
      _raise_event_s: $ => seq(
        kw('RaiseEvent'),
        field('name', choice(
          $.member_access,
          $.identifier
        )),
        field('argument', $._parenthesized_arguments)
      ),
      raise_event: $ => seq(
        $._raise_event_s,
        $._terminator
      ),
      parameters: $ => seq(
        '(', commaSep($.parameter), ')'
      ),
      parameter: $ => seq(
        optional(kw('Optional')),
        optional(choice(kw('ByVal'), kw('ByRef'), kw('ParamArray'))),
        field('name', $.identifier),
        field('rank', optional($.array_rank)),
        field('type', optional($.as_type)),
        optional(seq('=', field('value', $._expression)))
      ),
      external_declaration: $ => seq(
        field('modifiers', optional($.modifiers)),
        kw('Declare'),
        choice(kw('Function'), kw('Sub')),
        field('name', $.identifier),
        kw('Lib'),
        field('library', $.string), 
        optional(seq(kw('Alias'), $.string)),
        field('parameters', $.parameters),
        optional(field('return_type', $._as_return_type)),
      ),
      _statement: $ => choice(
        $._empty_statement,
        $.label_statement,
        $.var_declaration,
        $.const_declaration,
        $.assignment_statement,
        $.method_invocation,
        $.raise_event,
        $.if_statement,
        $.select_case_statement,
        $.while_statement,
        $.do_statement,
        $.for_statement,
        $.for_each_statement,
        $.with_statement,
        $.exit_statement,
        $.goto_statement,
        $.redim_statement,
        $.open_statement,
        $.print_statement,
        $.write_statement,
        $.line_input_statement,
        $.lock_unlock_statement,
        $.stop_statement,
        $.end_statement,
        $.return_statement,
        $.name_statement,
        $.on_error_statement,
        $.resume_statement,
        $.erase_statement,
        $.preprocessor_directive,
        // these statements are parsed as regular sub invocations:
        // $.pset_statement,
        // $.line_statement,
        // $.circle_statement,
        // $.scale_statement,
        // $.close_statement,
        // $.get_or_put_statement,
        // $.input_statement,
        // $.seek_statement,
        // $.kill_statement,
        // $.dir_statement,
        // $.chdrive_statement,
        // $.filecopy_statement,
        // $.shell_statement,
      ),

      _inline_statement: $ => choice(
        // $._empty_statement,
        alias($._var_declaration_s, $.var_declaration),
        alias($._const_declaration_s, $.const_declaration),
        alias($._assignment_statement_s, $.assignment_statement),
        alias($._method_invocation_s, $.method_invocation),
        alias($._raise_event_s, $.raise_event),
        alias($._exit_statement_s, $.exit_statement),
        alias($._goto_statement_s, $.goto_statement),
        alias($._redim_statement_s, $.redim_statement),
        alias($._open_statement_s, $.open_statement),
        alias($._print_statement_s, $.print_statement),
        alias($._write_statement_s, $.write_statement),
        alias($._line_input_statement_s, $.line_input_statement),
        alias($._lock_unlock_statement_s, $.lock_unlock_statement),
        alias($._stop_statement_s, $.stop_statement),
        alias($._end_statement_s, $.end_statement),
        alias($._return_statement_s, $.return_statement),
        alias($._name_statement_s, $.name_statement),
        alias($._on_error_statement_s, $.on_error_statement),
        alias($._resume_statement_s, $.resume_statement),
        alias($._erase_statement_s, $.erase_statement)
      ),
      _assignment_statement_s: $ => seq(
        optional(kw('Set')),
        field('left', $._assignable_var),
        token(prec(1, '=')),
        field('right', $._expression)
      ),

      _method_invocation_s: $ => choice(
        seq(
          field('target', choice($.member_access, alias($.identifier, $.name_access)))
        ),
        seq(
          field('target', choice($.member_access, alias($.identifier, $.name_access))),
          field('argument', $._sub_arguments)
        ),
        seq(
          kw('Call'),
          field('target', choice($.member_access, alias($.identifier, $.name_access))),
          optional(field('argument', $._parenthesized_arguments))
        )
      ),
      _exit_statement_s: $ => seq(
        kw('Exit'),
        choice(kw('Sub'), kw('Function'), kw('Property'), kw('Do'), kw('For'), kw('While'))
      ),
      _goto_statement_s: $ => seq(
        choice(kw('GoTo'), kw('GoSub')),
        choice($.identifier, '0')
      ),
      _erase_statement_s: $ => seq( // todo do we need this rule? treat it like a sub?
        kw('Erase'),
        commaSep1(choice(alias($.identifier, $.name_access), $.member_access))
      ),
      // ReDim Preserve arr(1 To 10, 1 To newLastIndex)
      _redim_statement_s: $ => seq(
        kw('ReDim'),
        optional(kw('Preserve')),
        field('name', choice(alias($.identifier, $.name_access), $.member_access)),
        field('rank', optional($.array_rank)),
        optional($.as_type)
      ),
      _on_error_statement_s: $ => seq(
        kw('On'), 
        kw('Error'),
        choice(
          alias($._goto_statement_s, $.goto_statement),
          alias($._resume_statement_s, $.resume_statement),
        )
      ),
      _resume_statement_s: $ => seq(
        kw('Resume'),
        optional(choice(
          kw('Next'),
          field('label', $.identifier)
        )),
      ),
      _empty_statement: $ => prec(1, $._newline), // a standalone line break
      label_statement: $ => seq(
        field('label', $.identifier), 
        ':', 
        choice(
          $._terminator, 
          seq($._inline_statement, $._terminator),
        )
      ),
      implements_declaration: $ => seq(
        kw('Implements'),
        $.identifier // classaccess
      ),

      assignment_statement: $ => seq(
        $._assignment_statement_s,
        $._terminator
      ),
      // obj.SubName
      // Call obj.SubName	
      // Call obj.SubName()
      method_invocation: $ => choice(
        seq(
          field('target', choice(alias($.identifier, $.name_access), $.member_access)),
          $._terminator // change to $._newline to avoid conflict with label_statement
        ),
        seq(
          field('target', choice(alias($.identifier, $.name_access), $.member_access)),
          // token(/[ \t]+/),
          field('argument', $._sub_arguments),
          $._terminator
        ),
        seq(
          kw('Call'),
          field('target', choice(alias($.identifier, $.name_access), $.member_access)),
          optional(field('argument', $._parenthesized_arguments)),
          $._terminator
        )
      ),

      // arguments but without parentheses
      _sub_arguments: $ => commasSep1($._argument_expression),
      
      if_statement: $ => choice(
        // Single-line If
        prec(2, seq(
          kw('If'), 
          field('condition', $._expression), 
          kw('Then'),
          field('consequence', $._inline_statement),
          optional(field('alternative', repeat(alias($.inline_elseif_clause, $.elseif_clause)))),
          optional(field('alternative', alias($.inline_else_clause, $.else_clause))),
          $._terminator
        )),
        // Block If/Else
        prec(1, seq(
          kw('If'), 
          field('condition', $._expression), 
          kw('Then'), 
          $._terminator,
          field('consequence', repeat1($._statement)),
          optional(field('alternative', repeat1($.elseif_clause))),
          optional(field('alternative', $.else_clause)),
          ci('End'), 
          token(/[ \t]+/),
          ci('If'), 
          $._terminator
        ))
      ),
      inline_elseif_clause: $ => seq(
        kw('Else'),
        kw('If'),
        field('condition', $._expression),
        kw('Then'),
        field('consequence', $._inline_statement)
      ),
      inline_else_clause: $ => seq(
        kw('Else'),
        field('alternative', $._inline_statement)
      ),

      elseif_clause: $ => seq(
        kw('ElseIf'), 
        field('condition', $._expression), 
        kw('Then'), 
        repeat1($._statement)
      ),

      else_clause: $ => seq(
        kw('Else'), 
        $._terminator,
        repeat1($._statement)
      ),

      select_case_statement: $ => seq(
        kw('Select'), 
        kw('Case'), 
        field('selector', $._expression), 
        repeat1($._terminator),
        optional(repeat1($.case_block)),
        optional($.case_else_block),
        ci('End'), 
        token(/[ \t]+/),
        ci('Select'), 
        $._terminator
      ),
      case_block: $ => seq(
        kw('Case'),
        commaSep1($.case_clause),
        $._terminator,
        optional(repeat1($._statement))
      ),
      case_else_block: $ => seq(
        kw('Case'), 
        kw('Else'), 
        $._terminator,
        optional(repeat1($._statement))
      ),
      case_clause: $ => choice(
        $._expression, 
        $.range_clause,
        seq(kw('Is'), $.relational_operator, $._expression)
      ),
      relational_operator: $ => token(choice('=', '<>', '<', '>', '<=', '>=')),
      while_statement: $ => seq(
        kw('While'), 
        field('condition', $._expression), 
        $._terminator,
        repeat($._statement),
        kw('Wend'), 
        $._terminator
      ),
      do_statement: $ => choice(
        seq(
          kw('Do'), 
          $._terminator, 
          repeat($._statement),
          kw('Loop'), 
          optional(choice(
            seq(kw('While'), field('condition', $._expression)), 
            seq(kw('Until'), field('condition', $._expression))
          )), 
          $._terminator
        ),
        seq(
          kw('Do'), 
          choice(
            seq(kw('While'), field('condition', $._expression)), 
            seq(kw('Until'), field('condition', $._expression))
          ), 
          $._terminator,
          repeat($._statement),
          kw('Loop'), 
          $._terminator
        )
      ),
      for_statement: $ => seq(
        kw('For'),
        field('variable', alias($.identifier, $.name_access)),
        '=', 
        $.range_clause,
        optional(seq(kw('Step'), field('step', $._expression))),
        $._terminator,
        repeat($._statement),
        kw('Next'), 
        optional(alias($.identifier, $.name_access)),
        $._terminator
      ),
      for_each_statement: $ => seq(
        kw('For'), 
        kw('Each'),
        field('variable', alias($.identifier, $.name_access)),
        kw('In'),
        field('collection', choice(
          alias($.identifier, $.name_access),
          $.member_access,
          $.function_invocation, // todo includes arr elem access?
        )),
        $._terminator,
        repeat($._statement),
        kw('Next'), 
        optional(alias($.identifier, $.name_access)), // TODO
        $._terminator
      ),
      open_statement: $ => seq(
        $._open_statement_s,
        $._terminator
      ),
      // Open <filename> For <mode> As #<filenum> [Len = <recordlen>]
      _open_statement_s: $ => seq(
        kw('Open'),
        field('pathname', $._expression),
        kw('For'),
        field('mode', choice(
          kw('Input'),
          kw('Output'),
          kw('Append'),
          kw('Binary'),
          kw('Random')
        )),
        optional(field(
          'access',
          seq(
            kw('Access'), 
            choice(
              kw('Read'), 
              kw('Write'), 
              seq(kw('Read'), kw('Write'))
            )
          )
        )),
        optional(field(
          'lock',
          choice(
            seq(
            kw('Lock'), 
            optional(choice(
              kw('Read'),
              kw('Write'),
              seq(kw('Read'), kw('Write'))
            ))),
            kw('Shared')
          )
        )),
        kw('As'),
        field('filenum', $._expression),
        optional(field(
          'len',
          seq(kw('Len'), '=', $._expression)
        ))
      ),

      reserved_identifier: $ => choice(
        // TODO check if missing any
        kw('Name'), 
        kw('Print'),
        kw('Write'),
        kw('Lock'),
        kw('Unlock'),
        kw('Public'),
        kw('Private'),
        kw('Default'),
        kw('WithEvents'),
        kw('Friend'),
        kw('Global'),
        kw('End')
      ),
      _assignable_var: $ => choice(
        alias($.reserved_identifier, $.name_access),
        alias($.identifier, $.name_access),
        $.member_access, 
        alias($.function_invocation, $.array_elem)
      ),
      filenum: $ => seq(
        '#',
        $._expression,
      ),

      // Print #<filenum>, [outputlist]
      _print_statement_s: $ => seq(
        choice(kw('Print'), kw('Debug.Print')),
        field('filenum', $._expression),
        repeat(seq(choice(',', ';'), $._expression)),
        optional(choice(',', ';')),
      ),
      print_statement: $ => seq(
        $._print_statement_s,
        $._terminator
      ),
      // Write #<filenum>, [outputlist]
      _write_statement_s: $ => seq(
        kw('Write'),
        field('filenum', $._expression),
        repeat(seq(',', $._expression)),
        optional(choice(',', ';'))
      ),
      write_statement: $ => seq(
        $._write_statement_s,
        $._terminator
      ),
      // Line Input #<filenum>, <var>
      _line_input_statement_s: $ => seq(
        token(/Line[ \t]+Input/), // make case insensitive TODO
        field('filenum', $._expression),
        ',',
        field('var', $._assignable_var)
      ),
      line_input_statement: $ => seq(
        $._line_input_statement_s,
        $._terminator
      ),

      // Lock #<filenum> [,[start] To [end]]
      // Unlock #<filenum> [,[start] To [end]]
      _lock_unlock_statement_s: $ => seq(
        choice(kw('Lock'), kw('Unlock')),
        field('filenum', $._expression),
        optional(seq(
          ',',
          choice($._expression, $.range_clause)
        ))
      ),
      lock_unlock_statement: $ => seq(
        $._lock_unlock_statement_s,
        $._terminator
      ),
      _stop_statement_s: $ => kw('Stop'),
      stop_statement: $ => seq($._stop_statement_s, $._terminator),
      _end_statement_s: $ => kw('End'),
      end_statement: $ => seq($._end_statement_s, $._terminator),
      _return_statement_s: $ => seq(
        kw('Return'),
        optional(field('label', $._expression)),
      ),
      return_statement: $ => seq($._return_statement_s, $._terminator),
      // Name <oldpathname> As <newpathname>
      _name_statement_s: $ => seq(
        kw('Name'),
        field('old_path', $._expression),
        kw('As'),
        field('new_path', $._expression),
        $._terminator
      ),
      name_statement: $ => seq(
        $._name_statement_s,
        $._terminator
      ),

      on_error_statement: $ => seq(
        $._on_error_statement_s,
        $._terminator
      ),
      resume_statement: $ => seq(
        $._resume_statement_s,
        $._terminator
      ),
      with_statement: $ => seq(
        kw('With'),
        field('target', $._expression), 
        $._terminator,
        repeat($._statement),
        kw('End'),
        kw('With'),
        $._terminator
      ),
      exit_statement: $ => seq(
        $._exit_statement_s,
        $._terminator
      ),
      goto_statement: $ => seq(
        $._goto_statement_s,
        $._terminator
      ),
      erase_statement: $ => seq(
        $._erase_statement_s,
        $._terminator
      ),
      redim_statement: $ => seq(
        $._redim_statement_s,
        $._terminator
      ),

      preprocessor_directive: $ => token(seq('#', /[^\r\n]*/)),

      //*** expressions ***
      _expression: $ => choice(
        $._literal,
        alias($.identifier, $.name_access),
        $._parenthesized_expression,
        $.member_access,
        $.function_invocation,
        $.unary_expression,
        $.binary_expression,
        $.instantiation,
        $.byval_expression,
        $.typeof_expression,
        $.filenum // TODO make it anonymous _
      ),
      _argument_expression: $ => seq(
        optional(seq(
          field('arg_name', $.identifier),
          ":="
        )),
        choice(
          $._expression,
          $.coordinate_pair,
          $.coordinate_pair_pair
        )
      ),
      coordinate_pair: $ => seq(
        '(',
        commasSep($._expression), 
        ')'
      ),
      coordinate_pair_pair: $ => seq(
        $.coordinate_pair,
        '-',
        $.coordinate_pair
      ),
      // TypeOf <expression> Is <type>
      typeof_expression: $ => seq(
        kw('TypeOf'),
        choice(alias($.identifier, $.name_access), $.member_access, $.function_invocation, $._literal, $._parenthesized_expression), // todo replace with expression?
        kw('Is'),
        $._type
      ),
      byval_expression: $ => seq(
        kw('ByVal'),
        $._expression
      ),
      _parenthesized_expression: $ => seq('(', $._expression, ')'),
      function_invocation: $ => seq(
        field('target', choice(
          $.member_access,
          alias($.identifier, $.name_access),
          $.function_invocation
        )),
        field('argument', $._parenthesized_arguments)
      ),
      _parenthesized_arguments: $ => seq(
        '(',
        commasSep($._expression), 
        ')'
      ),
      // only difference is that the target identifier is renamed to name_access
      _first_function_invocation_dot: $ => seq(
        field('target', alias($.identifier, $.name_access)),
        field('argument', $._parenthesized_arguments), 
        token.immediate('.')
      ),
      _function_invocation_dot: $ => seq(
        field('target', $.identifier),
        field('argument', $._parenthesized_arguments), 
        token.immediate('.')
      ),
      _dot_function_invocation: $ => seq(
        field('target', alias($.dot_identifier, $.identifier)),
        field('argument', $._parenthesized_arguments)
      ),
      // a.b
      // a(1).d
      // a.b.c("arg")
      // a.b.c(1, "a").d
      // a.b(c.d).e
      _member_access1: $ => seq(
        field('first',
          choice(
            alias($._first_function_invocation_dot, $.function_invocation), 
            alias($.identifier_dot, $.name_access)
          )
        ),
        field('middle',
          repeat(choice(
            alias($._function_invocation_dot, $.function_invocation), 
            alias($.identifier_dot, $.identifier)
          ))
        ),
        field('last', $.identifier)
      ),
      // .a.b
      // .a.b(1).c
      // .a(1).d
      _member_access2: $ => seq(
        field('second',
          choice(
            alias($._dot_function_invocation, $.function_invocation), 
            alias($.dot_identifier, $.identifier)
          )
        ),
        field('middle',
          repeat(choice(
            alias($._dot_function_invocation, $.function_invocation), 
            alias($.dot_identifier, $.identifier)
          ))
        ),
        field('last', alias($.dot_identifier, $.identifier))
      ),
      // .a
      _member_access3: $ => field('second', alias($.dot_identifier, $.identifier)),
      member_access: $ => choice(
        $._member_access1,
        $._member_access2,
        $._member_access3
      ),

      identifier_dot: $ => token(choice(
        // Escaped identifier in [] (can be a keyword inside)
        /\[(?:[^\]\r\n]+)\]\./,
        // Unescaped identifier (start with letter/underscore, followed by letters/digits/underscore, optionally with type character)
        /[A-Za-z_][A-Za-z_0-9]*[$%&@#!]?\./   // allow type-declaration suffix in identifier (e.g., foo$, bar!)
      )),

      dot_identifier: $ => token(choice(
        // Escaped identifier in [] (can be a keyword inside)
        /\.\[(?:[^\]\r\n]+)\]/,
        // Unescaped identifier (start with letter/underscore, followed by letters/digits/underscore, optionally with type character)
        /\.[A-Za-z_][A-Za-z_0-9]*[$%&@#!]?/   // allow type-declaration suffix in identifier (e.g., foo$, bar!)
      )),

      instantiation: $ => seq(
        kw('New'),
        field('class', $._type)
      ),
     
      unary_expression: $ => prec(8, seq(
        field('operator', choice(kw('Not'), kw('AddressOf'), '-', '+')),
        field('operand', $._expression)
      )),

      binary_expression: $ => {
        const table = [
          [7, '^'],
          [6, choice('*', '/', '\\', kw('Mod'))],
          [5, choice('+', '-')],
          [4, kw('&')],
          [2, choice('=', '<>', '<', '>', '<=', '>=', kw('Is'), kw('Like'))],
          [1, choice(kw('And'), kw('Or'), kw('Xor'), kw('Eqv'), kw('Imp'))]
        ];
        return choice(...table.map(([precLevel, op]) =>
          prec.left(
            precLevel, 
            seq(field('left', $._expression), field('operator', op), field('right', $._expression))
          )
        ));
      },

      _literal: $ => choice(
        $.boolean,
        $.integer,
        $.float,
        $.string,
        $.date
      ),

      boolean: $ => token(choice(kw('True'), kw('False'))),

      integer: $ => token(choice(
        // Decimal literal (optional type suffix)
        /\d+(?:US|UI|UL|S|I|L|%|&)?/i,
        // Hexadecimal literal (prefix &H)
        /&H[0-9A-F]+(?:US|UI|UL|S|I|L|%|&)?/i,
        // Octal literal (prefix &O)
        /&O[0-7]+(?:US|UI|UL|S|I|L|%|&)?/i
      )), 

      float: $ => token(choice(
        // Formats: D (integer) . D (fraction) E? exponent, etc., with optional FP type suffix (F, R, D, !, #, @)
        /\d+\.\d+([Ee][+-]?\d+)?[FfRrDd!#@]?/,
        /\.\d+([Ee][+-]?\d+)?[FfRrDd!#@]?/,
        /\d+([Ee][+-]?\d+)[FfRrDd!#@]?/,
        /\d+[FfRrDd!#@]/
      )),

      string: $ => token(seq(
        '"',
        repeat(choice(/[^"\r\n]/, /""/)),  // double "" inside represents a quote
        '"'
      )),

      // Date literal: #MM/dd/yyyy [hh:mm[:ss] [AM|PM]]#
      date: $ => token(seq(
       '#',
       /[0-9/\-:\sAPMapm]+/,  // simplified pattern: digits, '/', '-', ':', whitespace, AM/PM
       '#'
      )),

      // Identifiers (case-insensitive, including escaped [bracketed] identifiers and type-char suffix)
      identifier: $ => token(choice(
        // Escaped identifier in [] (can be a keyword inside)
        /\[(?:[^\]\r\n]+)\]/,
        // Unescaped identifier (start with letter/underscore, followed by letters/digits/underscore, optionally with type character)
        /[A-Za-z_][A-Za-z_0-9]*[$%&@#!]?/   // allow type-declaration suffix in identifier (e.g., foo$, bar!)
      )),

      // Comment: `'` or `REM` to end of line
      comment: $ => token(choice(
        seq("'", token(/[^\r\n]*/)),
        seq(kw('REM'), token(/[\s:][^\r\n]*/))
      )),

      _newline: $ => /\r?\n/,

      _line_continuation: $ => token(seq('_', /[ \t]*/, /\r?\n/)),

      // Statement terminator
      _terminator: $ => choice($._newline, ':')
  }
});

// Helper: comma-separated list (zero or more)
function commaSep(rule) {
  return optional(commaSep1(rule));
}

function kw(word) {
  // token + positive precedence guarantees the keyword wins ties
  return token(prec(1, ci(word)));
}

// Helper: comma-separated list (one or more), allowing a newline after commas
function commaSep1(rule) {
  return seq(rule, repeat(seq(token(seq(',', optional(/\r?\n/))), rule)));
}

function commasSep(rule) {
  return optional(commasSep1(rule));
}

// function semicolonSep1(rule) {
//   return seq(rule, repeat(seq(token(seq(';', optional(/\r?\n/))), rule)));
// }

function commasSep1(rule) {
  return seq(
    repeat(','), // do not do token(repeat(','))
    rule,
    repeat(seq(
      token(repeat1(',')), // but this is ok, because there is at least one comma
      optional(rule)
    ))
  );
}

// Case-insensitive literal helper: creates a regex that matches the given keyword in any case
function ci(keyword) {
  const pattern = keyword.split('').map(ch => {
    if (/[A-Za-z]/.test(ch)) {
      return `[${ch.toLowerCase()}${ch.toUpperCase()}]`;
    }
    // Escape any regex special characters (though keywords are alphabetic in VB)
    return ch.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  }).join('');
  return new RegExp(pattern);
}
